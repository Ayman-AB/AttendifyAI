"""
benchmark_matching.py  --  Task 4 acceptance check.

Synthetic: 100 students x 3 photos, 60 detected faces.
Measures old per-face loop vs new batch_match.
Target: batch < 0.2 s.
"""
import os
import sys
import time
import json
import types

# Ensure backend root on path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Stub out insightface / mysql so we can import the engine without real deps
sys.modules.setdefault("cv2", types.ModuleType("cv2"))
if "insightface" not in sys.modules:
    insightface_stub = types.ModuleType("insightface")
    insightface_stub.app = types.ModuleType("insightface.app")
    insightface_stub.app.FaceAnalysis = lambda *a, **kw: types.SimpleNamespace(prepare=lambda *a, **kw: None)
    sys.modules["insightface"] = insightface_stub
    sys.modules["insightface.app"] = insightface_stub.app

# Stub mysql so database.py doesn't fail to import
if "mysql" not in sys.modules:
    mysql_mod = types.ModuleType("mysql")
    mysql_mod.__path__ = []
    conn_mod = types.ModuleType("mysql.connector")
    pool_mod = types.ModuleType("mysql.connector.pooling")
    err_mod = types.ModuleType("mysql.connector.errors")

    class _PoolError(Exception):
        pass

    class _Error(Exception):
        pass

    class _Pool:
        def __init__(self, *a, **kw):
            raise _Error("not available")

    conn_mod.Error = _Error
    err_mod.PoolError = _PoolError
    pool_mod.MySQLConnectionPool = _Pool
    mysql_mod.connector = conn_mod
    sys.modules["mysql"] = mysql_mod
    sys.modules["mysql.connector"] = conn_mod
    sys.modules["mysql.connector.pooling"] = pool_mod
    sys.modules["mysql.connector.errors"] = err_mod

import numpy as np
from utils.face_recognition import FaceRecognitionEngine

RNG = np.random.default_rng(42)
N_STUDENTS = 100
PHOTOS_PER_STUDENT = 3
N_DETECTED = 60
DIM = 512
THRESHOLD = 0.52


def _random_unit(shape):
    v = RNG.standard_normal(shape).astype(np.float32)
    norms = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / norms


def build_dataset():
    students = []
    for i in range(N_STUDENTS):
        embeddings = _random_unit((PHOTOS_PER_STUDENT, DIM)).tolist()
        students.append({
            "student_id": i + 1,
            "student_name": f"Student {i + 1}",
            "face_embeddings": json.dumps({"embeddings": embeddings, "image_hashes": []}),
        })
    detected_embeddings = _random_unit((N_DETECTED, DIM)).tolist()
    return students, detected_embeddings


def old_loop(engine, embeddings, students):
    """Old code: find_student_by_embedding called once per detected face."""
    detected = set()
    confidence_map = {}
    for emb in embeddings:
        student, conf = engine.find_student_by_embedding(emb, students, THRESHOLD)
        if student:
            sid = student["student_id"]
            detected.add(sid)
            if sid not in confidence_map or conf > confidence_map[sid]:
                confidence_map[sid] = conf
    return detected, confidence_map


def new_batch(engine, embeddings, students):
    return engine.batch_match(embeddings, students, THRESHOLD)


def main():
    students, detected_embeddings = build_dataset()
    engine = FaceRecognitionEngine.__new__(FaceRecognitionEngine)
    engine.model = None  # no real model needed

    RUNS = 3

    # ----- OLD (per-face loop) -----
    times_old = []
    for _ in range(RUNS):
        t0 = time.perf_counter()
        old_loop(engine, detected_embeddings, students)
        times_old.append(time.perf_counter() - t0)
    old_avg = sum(times_old) / RUNS

    # ----- NEW (batch) -----
    times_new = []
    for _ in range(RUNS):
        t0 = time.perf_counter()
        new_batch(engine, detected_embeddings, students)
        times_new.append(time.perf_counter() - t0)
    new_avg = sum(times_new) / RUNS

    print(f"\nBenchmark  ({N_STUDENTS} students x {PHOTOS_PER_STUDENT} photos, {N_DETECTED} faces)")
    print(f"  BEFORE (per-face find_student_by_embedding loop): {old_avg*1000:.1f} ms")
    print(f"  AFTER  (batch_match, matrix built once):          {new_avg*1000:.1f} ms")
    speedup = old_avg / new_avg if new_avg else float("inf")
    print(f"  Speedup: {speedup:.1f}x")
    if new_avg < 0.2:
        print("  ✅ PASS: batch < 200 ms target")
    else:
        print(f"  ❌ FAIL: batch {new_avg*1000:.1f} ms >= 200 ms target")


if __name__ == "__main__":
    main()
