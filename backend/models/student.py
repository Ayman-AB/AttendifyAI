from models.database import db
from core.security import hash_password
import json


def _invalidate_face_cache(class_name=None):
    try:
        from utils.face_recognition import face_engine

        if face_engine is not None and hasattr(face_engine, "invalidate_cache"):
            face_engine.invalidate_cache(class_name)
    except Exception:
        pass


class Student:
    """Modèle pour les étudiants"""

    @staticmethod
    def create(name, email, face_embeddings, password, class_id=None):
        """Créer un nouvel étudiant et son compte utilisateur dans une transaction."""
        # Vérifier si l'email existe déjà dans users ou students
        if db.fetch_one("SELECT 1 FROM users WHERE email = %s", (email,)):
            raise ValueError("A user with this email already exists")
        if db.fetch_one("SELECT 1 FROM students WHERE email = %s", (email,)):
            raise ValueError("A student with this email already exists")

        if isinstance(face_embeddings, str):
            embeddings_json = face_embeddings
        else:
            embeddings_json = json.dumps(face_embeddings)

        hashed_pw = hash_password(password)

        conn = db.get_connection()
        try:
            cursor = conn.cursor()
            try:
                class_code = ""
                if class_id is not None:
                    cursor.execute(
                        "SELECT class_code FROM classes WHERE class_id = %s",
                        (class_id,),
                    )
                    class_row = cursor.fetchone()
                    if not class_row:
                        raise LookupError("Selected class does not exist")
                    class_code = class_row[0]

                # 1. Créer le compte utilisateur (role = student)
                user_query = """
                    INSERT INTO users (email, full_name, password_hash, role, is_active)
                    VALUES (%s, %s, %s, 'student', TRUE)
                """
                cursor.execute(user_query, (email, name, hashed_pw))
                user_id = cursor.lastrowid

                # 2. Créer l'enregistrement étudiant lié
                student_query = """
                    INSERT INTO students (user_id, student_name, class, email, face_embeddings)
                    VALUES (%s, %s, %s, %s, %s)
                """
                cursor.execute(student_query, (user_id, name, class_code, email, embeddings_json))
                student_id = cursor.lastrowid

                if class_id is not None:
                    cursor.execute(
                        "INSERT INTO class_students (class_id, student_id) VALUES (%s, %s)",
                        (class_id, student_id),
                    )

                conn.commit()
                _invalidate_face_cache(class_code or None)
                return student_id
            finally:
                cursor.close()
        except Exception as e:
            conn.rollback()
            if getattr(e, "errno", None) == 1062:
                raise ValueError("A user with this email already exists") from e
            raise
        finally:
            conn.close()

    _SUMMARY_SELECT = """
        SELECT
            student_id,
            student_name,
            class,
            email,
            created_at,
            user_id,
            CASE
                WHEN face_embeddings IS NULL OR TRIM(face_embeddings) = '' OR NOT JSON_VALID(face_embeddings) THEN 0
                WHEN JSON_TYPE(face_embeddings) = 'OBJECT'
                    THEN CASE
                        WHEN JSON_TYPE(JSON_EXTRACT(face_embeddings, '$.embeddings')) = 'ARRAY'
                            THEN JSON_LENGTH(face_embeddings, '$.embeddings')
                        ELSE 0
                    END
                WHEN JSON_TYPE(face_embeddings) = 'ARRAY'
                    THEN COALESCE(JSON_LENGTH(face_embeddings), 0)
                ELSE 0
            END AS photos_count
        FROM students
    """

    @staticmethod
    def get_by_id(student_id):
        """Récupérer un étudiant par ID"""
        query = "SELECT * FROM students WHERE student_id = %s"
        return db.fetch_one(query, (student_id,))
    
    @staticmethod
    def get_all():
        """Récupérer tous les étudiants"""
        query = "SELECT * FROM students"
        return db.fetch_all(query)
    
    @staticmethod
    def get_by_class(class_name):
        """Récupérer tous les étudiants d'une classe"""
        query = "SELECT * FROM students WHERE class = %s"
        return db.fetch_all(query, (class_name,))

    @classmethod
    def get_by_id_summary(cls, student_id):
        """Récupérer un étudiant par ID sans charger face_embeddings."""
        query = f"{cls._SUMMARY_SELECT} WHERE student_id = %s"
        return db.fetch_one(query, (student_id,))

    @classmethod
    def get_all_summary(cls):
        """Récupérer tous les étudiants sans charger face_embeddings."""
        return db.fetch_all(cls._SUMMARY_SELECT)

    @classmethod
    def get_by_class_summary(cls, class_name):
        """Récupérer les étudiants d'une classe sans charger face_embeddings."""
        query = f"{cls._SUMMARY_SELECT} WHERE class = %s"
        return db.fetch_all(query, (class_name,))

    @staticmethod
    def email_exists(email: str) -> bool:
        """Vérifier si un email étudiant existe déjà (insensible à la casse)."""
        normalized = (email or "").strip().lower()
        if not normalized:
            return False
        return db.fetch_one(
            "SELECT 1 FROM students WHERE LOWER(email) = %s LIMIT 1",
            (normalized,),
        ) is not None

    @staticmethod
    def get_all_face_hashes() -> set[str]:
        """Extraire uniquement $.image_hashes côté SQL et parser le résultat minimal."""
        rows = db.fetch_all(
            """
            SELECT CASE
                     WHEN JSON_VALID(face_embeddings) AND JSON_TYPE(face_embeddings) = 'OBJECT'
                       THEN JSON_EXTRACT(face_embeddings, '$.image_hashes')
                     ELSE NULL
                   END AS image_hashes
            FROM students
            WHERE face_embeddings IS NOT NULL AND face_embeddings != ''
            """
        ) or []
        hashes: set[str] = set()
        for row in rows:
            raw = row.get("image_hashes")
            if raw is None:
                continue
            if isinstance(raw, (bytes, bytearray)):
                raw = bytes(raw).decode("utf-8", errors="ignore")
            if isinstance(raw, str):
                raw = raw.strip()
                if not raw:
                    continue
                try:
                    parsed = json.loads(raw)
                except ValueError:
                    continue
            elif isinstance(raw, list):
                parsed = raw
            else:
                continue
            if isinstance(parsed, list):
                for image_hash in parsed:
                    if isinstance(image_hash, str) and image_hash:
                        hashes.add(image_hash)
        return hashes

    @staticmethod
    def set_class(student_id, class_id):
        conn = db.get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            try:
                cursor.execute(
                    "SELECT student_id FROM students WHERE student_id = %s",
                    (student_id,),
                )
                if not cursor.fetchone():
                    return False

                class_code = ""
                if class_id is not None:
                    cursor.execute(
                        "SELECT class_code FROM classes WHERE class_id = %s",
                        (class_id,),
                    )
                    class_row = cursor.fetchone()
                    if not class_row:
                        raise LookupError("Selected class does not exist")
                    class_code = class_row["class_code"]

                cursor.execute(
                    "UPDATE students SET class = %s WHERE student_id = %s",
                    (class_code, student_id),
                )
                cursor.execute(
                    "DELETE FROM class_students WHERE student_id = %s",
                    (student_id,),
                )
                if class_id is not None:
                    cursor.execute(
                        "INSERT INTO class_students (class_id, student_id) VALUES (%s, %s)",
                        (class_id, student_id),
                    )
                conn.commit()
                _invalidate_face_cache()
                return True
            finally:
                cursor.close()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    
    @staticmethod
    def update(student_id, name=None, email=None, face_embeddings=None):
        """Mettre à jour un étudiant et son compte utilisateur associé"""
        student = db.fetch_one("SELECT user_id, email FROM students WHERE student_id = %s", (student_id,))
        if not student:
            return False
        user_id = student.get("user_id")
        old_email = student.get("email")

        # Vérifier l'unicité de l'email s'il change
        if email is not None and email != old_email:
            existing_user = db.fetch_one("SELECT user_id FROM users WHERE email = %s AND user_id != %s", (email, user_id or 0))
            if existing_user:
                raise ValueError("A user with this email already exists")
            existing_student = db.fetch_one("SELECT student_id FROM students WHERE email = %s AND student_id != %s", (email, student_id))
            if existing_student:
                raise ValueError("A student with this email already exists")

        updates = []
        params = []
        
        if name is not None:
            updates.append("student_name = %s")
            params.append(name)
        if email is not None:
            updates.append("email = %s")
            params.append(email)
        if face_embeddings is not None:
            updates.append("face_embeddings = %s")
            embeddings_json = json.dumps(
                face_embeddings.tolist()
                if hasattr(face_embeddings, "tolist")
                else face_embeddings
            )
            params.append(embeddings_json)
        
        if not updates:
            return False
        
        params.append(student_id)
        query = f"UPDATE students SET {', '.join(updates)} WHERE student_id = %s"
        db.execute_query(query, params)

        # Mettre à jour la table users synchronisée
        user_updates = []
        user_params = []
        if name is not None:
            user_updates.append("full_name = %s")
            user_params.append(name)
        if email is not None:
            user_updates.append("email = %s")
            user_params.append(email)

        if user_updates:
            if user_id:
                user_params.append(user_id)
                db.execute_query(f"UPDATE users SET {', '.join(user_updates)} WHERE user_id = %s", user_params)
            elif old_email:
                user_params.append(old_email)
                db.execute_query(f"UPDATE users SET {', '.join(user_updates)} WHERE email = %s AND role = 'student'", user_params)

        if face_embeddings is not None or name is not None:
            _invalidate_face_cache()

        return True

    @staticmethod
    def clear_face_profiles(student_id):
        """Remove the stored face embeddings and image hashes for a student."""
        query = "UPDATE students SET face_embeddings = %s WHERE student_id = %s"
        empty_face_data = json.dumps({"embeddings": [], "image_hashes": []})
        db.execute_query(query, (empty_face_data, student_id))
        _invalidate_face_cache()
        return True
    
    @staticmethod
    def delete(student_id):
        """Supprimer un étudiant et son compte utilisateur associé"""
        student = db.fetch_one("SELECT user_id, email FROM students WHERE student_id = %s", (student_id,))
        if not student:
            return False
        user_id = student.get("user_id")
        email = student.get("email")

        # Supprimer de students
        db.execute_query("DELETE FROM students WHERE student_id = %s", (student_id,))

        # Supprimer le compte utilisateur
        if user_id:
            db.execute_query("DELETE FROM users WHERE user_id = %s", (user_id,))
        elif email:
            db.execute_query("DELETE FROM users WHERE email = %s AND role = 'student'", (email,))

        _invalidate_face_cache()
        return True
