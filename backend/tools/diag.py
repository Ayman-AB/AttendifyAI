"""Run system diagnostics for AttendifyAI backend (database connection, face recognition model, and configuration)."""
import os
import sys

# Ensure backend root is on sys.path
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from config import get_settings


def main():
    print("=" * 60)
    print("AttendifyAI Backend Diagnostics")
    print("=" * 60)

    settings = get_settings()
    print(f"App Name: {settings.app_name}")
    print(f"App Version: {settings.app_version}")
    print(f"FLASK_DEBUG (debug mode): {settings.debug}")
    print(f"Frontend Origin: {settings.frontend_origin}")
    print(f"Database: {settings.mysql_user}@{settings.mysql_host}:{settings.mysql_port}/{settings.mysql_database}")

    # Test Database
    print("\n[1/2] Testing Database Connectivity...")
    try:
        from models.database import db
        db.connect()
        result = db.fetch_one("SELECT 1 AS check_val, DATABASE() AS current_db")
        print(f"  ✅ Database OK: connected to {result.get('current_db')} (result: {result.get('check_val')})")
        db.disconnect()
    except Exception as exc:
        print(f"  ❌ Database connection failed: {exc}")

    # Test Face Recognition Model
    print("\n[2/2] Testing Face Recognition Module...")
    try:
        from utils.face_recognition import face_recognizer
        status = "Initialized" if face_recognizer.is_initialized else "Not initialized (lazy load)"
        print(f"  ℹ️ Face Recognizer Status: {status}")
        print(f"  ℹ️ Detection Model: {settings.face_detection_model}")
        print(f"  ℹ️ Similarity Threshold: {settings.face_similarity_threshold}")
    except Exception as exc:
        print(f"  ❌ Face recognition module check failed: {exc}")

    print("=" * 60)


if __name__ == "__main__":
    main()
