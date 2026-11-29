import cv2
import numpy as np
import json
import os
import threading
import time
from typing import Optional
from config import get_settings

settings = get_settings()
MATRIX_CACHE_TTL_SECONDS = 60.0

# Désactiver CUDA pour forcer CPU (résoudre les problèmes ONNX)
os.environ['CUDA_VISIBLE_DEVICES'] = '-1'

# Import InsightFace avec gestion d'erreur
try:
    import insightface
    INSIGHTFACE_AVAILABLE = True
except ImportError:
    INSIGHTFACE_AVAILABLE = False
    print("⚠️ InsightFace non trouvé, installez-le avec: pip install insightface")

class FaceRecognitionEngine:
    """Moteur de reconnaissance faciale"""
    
    def __init__(self):
        self.model = None
        self._cache_lock = threading.Lock()
        self._matrix_cache = {}
        self._cache_epoch = 0
        self._cache_ttl = MATRIX_CACHE_TTL_SECONDS
        if INSIGHTFACE_AVAILABLE:
            self.initialize_model()
        else:
            print("❌ InsightFace non disponible")

    def _ensure_cache_state(self):
        if not hasattr(self, "_cache_lock"):
            self._cache_lock = threading.Lock()
            self._matrix_cache = {}
            self._cache_epoch = 0
            self._cache_ttl = MATRIX_CACHE_TTL_SECONDS

    def invalidate_cache(self, class_name: Optional[str] = None):
        """Invalidate cached student embedding matrices (for a class or all classes)."""
        self._ensure_cache_state()
        with self._cache_lock:
            self._cache_epoch += 1
            if class_name is None:
                self._matrix_cache.clear()
                return
            self._matrix_cache.pop(class_name, None)
            if class_name != "All classes":
                self._matrix_cache.pop("All classes", None)
    
    def initialize_model(self):
        """Initialiser le modèle InsightFace"""
        try:
            if not INSIGHTFACE_AVAILABLE:
                print("❌ InsightFace non disponible")
                return
            
            # Créer le modèle avec CPU uniquement
            # TODO verify why he import all insightface
            self.model = insightface.app.FaceAnalysis(
                name=settings.face_detection_model,
                providers=['CPUExecutionProvider'],  # Forcer CPU
                allowed_modules=['detection', 'recognition'],
            )
            self.model.prepare(ctx_id=-1)  # -1 pour CPU uniquement
            print(f"✅ Modèle {settings.face_detection_model} initialisé (CPU Mode)")
        except Exception as e:
            import traceback
            print(f"❌ Erreur initialisation modèle: {e}")
            print(traceback.format_exc())
            self.model = None
    
    def extract_face_embedding_from_image(self, img):
        """Extraire l'embedding du visage d'une image (numpy array)"""
        try:
            if self.model is None:
                return None, "Modèle IA non initialisé"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return None, "Aucun visage détecté"
            #TODO he is taking just one face , the most appearing one 
            # Prendre le plus grand visage détecté
            face = max(faces, key=lambda f: (f.bbox[2]-f.bbox[0]) * (f.bbox[3]-f.bbox[1]))
            embedding = face.embedding
            
            return embedding, "Succès"
        except Exception as e:
            return None, f"Erreur: {str(e)}"
    
    def extract_face_embedding(self, image_path):
        """Extraire l'embedding du visage d'une image"""
        try:
            if self.model is None:
                return None, "Modèle IA non initialisé"
            
            img = cv2.imread(image_path)
            if img is None:
                return None, "Image non trouvée"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return None, "Aucun visage détecté"
            
            # Prendre le plus grand visage détecté
            face = max(faces, key=lambda f: (f.bbox[2]-f.bbox[0]) * (f.bbox[3]-f.bbox[1]))
            embedding = face.embedding
            
            return embedding, "Succès"
        except Exception as e:
            return None, f"Erreur: {str(e)}"
    
    def extract_multiple_embeddings(self, image_path):
        """Extraire les embeddings de tous les visages d'une image"""
        try:
            if self.model is None:
                return [], "Modèle IA non initialisé"
            
            img = cv2.imread(image_path)
            if img is None:
                return [], "Image non trouvée"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return [], "Aucun visage détecté"
            
            embeddings = [face.embedding for face in faces]
            return embeddings, f"{len(embeddings)} visage(s) détecté(s)"
        except Exception as e:
            return [], f"Erreur: {str(e)}"
    
    def extract_multiple_embeddings_from_image(self, img):
        """Extraire les embeddings de tous les visages d'une image (numpy array)"""
        try:
            if self.model is None:
                return [], "Modèle IA non initialisé"
            
            if img is None:
                return [], "Image non valide"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return [], "Aucun visage détecté"
            
            embeddings = [face.embedding for face in faces]
            return embeddings, f"{len(embeddings)} visage(s) détecté(s)"
        except Exception as e:
            return [], f"Erreur: {str(e)}"
    
    def compare_embeddings(self, embedding1, embedding2):
        """Comparer deux embeddings (similarité cosinus vectorisée)"""
        try:
            emb1 = np.array(embedding1, dtype=np.float32)
            emb2 = np.array(embedding2, dtype=np.float32)
            n1 = np.linalg.norm(emb1)
            n2 = np.linalg.norm(emb2)
            if n1 == 0 or n2 == 0:
                return 0.0
            return float(np.dot(emb1, emb2) / (n1 * n2))
        except Exception:
            return 0.0
    
    @staticmethod
    def _build_student_matrix(students_data):
        """Build a normalised embedding matrix from students_data.

        Returns:
            matrix: np.ndarray of shape (N, D) with normalised rows
            student_mapping: list[dict] parallel to matrix rows (one entry per embedding)
        """
        matrix_rows = []
        student_mapping = []
        for student in students_data:
            if 'face_embeddings' not in student:
                continue
            try:
                stored = student['face_embeddings']
                stored_data = json.loads(stored) if isinstance(stored, str) else stored
                if isinstance(stored_data, dict):
                    embs = stored_data.get('embeddings', [])
                elif isinstance(stored_data, list):
                    embs = stored_data
                else:
                    embs = []
                for e in embs:
                    arr = np.array(e, dtype=np.float32)
                    n = np.linalg.norm(arr)
                    if n > 0:
                        matrix_rows.append(arr / n)
                        student_mapping.append(
                            {k: v for k, v in student.items() if k != 'face_embeddings'}
                        )
            except Exception:
                continue
        if not matrix_rows:
            return None, []
        return np.vstack(matrix_rows), student_mapping

    def _get_or_build_matrix(self, students_data, cache_key=None, students_loader=None):
        """Return cached normalized matrix and mapping for cache_key, or build and cache it."""
        if not cache_key:
            return self._build_student_matrix(students_data or [])

        self._ensure_cache_state()
        now = time.monotonic()
        with self._cache_lock:
            cached = self._matrix_cache.get(cache_key)
            if cached is not None:
                expires_at, matrix, student_mapping = cached
                if now < expires_at:
                    return matrix, student_mapping
                self._matrix_cache.pop(cache_key, None)
            epoch_before = self._cache_epoch

        source_students = students_loader() if students_loader is not None else (students_data or [])
        matrix, student_mapping = self._build_student_matrix(source_students or [])
        expires_at = time.monotonic() + self._cache_ttl

        with self._cache_lock:
            if self._cache_epoch == epoch_before:
                self._matrix_cache[cache_key] = (expires_at, matrix, student_mapping)
        return matrix, student_mapping

    def batch_match(self, embeddings, students_data, threshold=None, cache_key=None, students_loader=None):
        """Match ALL detected face embeddings against students in one matrix multiply.

        Builds the student matrix ONCE, then for each detected face computes
        cosine scores with a single dot product row.  Applies best-score-per-student
        logic (Ayman's rescan logic depends on the same behaviour as the old loop).

        Returns:
            detected_student_ids: set of matched student_id integers
            confidence_map: dict[student_id -> best float confidence]
        """
        similarity_threshold = threshold or settings.face_similarity_threshold
        detected_student_ids = set()
        confidence_map = {}

        if not embeddings or (not cache_key and not students_data):
            return detected_student_ids, confidence_map

        matrix, student_mapping = self._get_or_build_matrix(
            students_data,
            cache_key=cache_key,
            students_loader=students_loader,
        )
        if matrix is None:
            return detected_student_ids, confidence_map

        for embedding in embeddings:
            query = np.array(embedding, dtype=np.float32)
            q_norm = np.linalg.norm(query)
            if q_norm == 0:
                continue
            query = query / q_norm
            scores = np.dot(matrix, query)
            best_idx = int(np.argmax(scores))
            best_score = float(scores[best_idx])
            if best_score >= similarity_threshold:
                matched = student_mapping[best_idx]
                s_id = matched['student_id']
                detected_student_ids.add(s_id)
                if s_id not in confidence_map or best_score > confidence_map[s_id]:
                    confidence_map[s_id] = best_score

        return detected_student_ids, confidence_map

    def find_student_by_embedding(self, embedding, students_data, threshold=None, cache_key=None, students_loader=None):
        """Trouver l'étudiant correspondant basé sur l'embedding avec matching matriciel ultra-rapide.

        Delegates to batch_match (single embedding) so the matrix is built once
        and we keep the exact same return contract.
        """
        detected, confidence_map = self.batch_match(
            [embedding],
            students_data,
            threshold,
            cache_key=cache_key,
            students_loader=students_loader,
        )
        if not detected:
            # Return best non-matching score for the caller
            try:
                matrix, student_mapping = self._get_or_build_matrix(
                    students_data,
                    cache_key=cache_key,
                    students_loader=students_loader,
                )
                if matrix is None:
                    return None, 0.0
                query = np.array(embedding, dtype=np.float32)
                q_norm = np.linalg.norm(query)
                if q_norm == 0:
                    return None, 0.0
                scores = np.dot(matrix, query / q_norm)
                return None, float(np.max(scores))
            except Exception:
                return None, 0.0
        # Return the student with the best confidence
        best_sid = max(confidence_map, key=confidence_map.get)
        best_score = confidence_map[best_sid]
        matched_student = next(
            (s for s in (students_data or []) if s.get('student_id') == best_sid), None
        )
        if matched_student is None and cache_key:
            _, student_mapping = self._get_or_build_matrix(
                students_data,
                cache_key=cache_key,
                students_loader=students_loader,
            )
            matched_student = next(
                (s for s in student_mapping if s.get('student_id') == best_sid), None
            )
        return matched_student, best_score

# Instance globale
face_engine = FaceRecognitionEngine()
