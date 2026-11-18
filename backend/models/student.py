from models.database import db
import hashlib
import hmac
import json
import secrets

class Student:
    """Modèle pour les étudiants"""

    PASSWORD_HASH_ITERATIONS = 600_000

    @staticmethod
    def hash_password(password):
        """Hash a password with PBKDF2 and a random salt."""
        if not password:
            raise ValueError("Password cannot be empty")

        salt = secrets.token_bytes(16)
        password_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            Student.PASSWORD_HASH_ITERATIONS,
        )
        return (
            f"pbkdf2_sha256${Student.PASSWORD_HASH_ITERATIONS}"
            f"${salt.hex()}${password_hash.hex()}"
        )

    @staticmethod
    def verify_password(password, encoded_hash):
        """Verify a password against a PBKDF2 hash."""
        if not password or not encoded_hash:
            return False

        try:
            algorithm, iterations, salt_hex, stored_hash = encoded_hash.split("$")
            if (
                algorithm != "pbkdf2_sha256"
                or int(iterations) != Student.PASSWORD_HASH_ITERATIONS
            ):
                return False

            salt = bytes.fromhex(salt_hex)
            expected_hash = bytes.fromhex(stored_hash)
            if len(salt) != 16 or len(expected_hash) != 32:
                return False

            calculated_hash = hashlib.pbkdf2_hmac(
                "sha256",
                password.encode("utf-8"),
                salt,
                Student.PASSWORD_HASH_ITERATIONS,
            )
            return hmac.compare_digest(calculated_hash, expected_hash)
        except (AttributeError, ValueError, TypeError):
            return False
    
    @staticmethod
    def create(name, class_name, email, face_embeddings, password):
        """Créer un nouvel étudiant"""
        query = """
            INSERT INTO students (student_name, class, email, password_hash, face_embeddings)
            VALUES (%s, %s, %s, %s, %s)
        """
        exists = db.fetch_one("SELECT 1 FROM students WHERE email = %s", (email,),)
        if exists:
            raise ValueError("A student with this email already exists")
        # face_embeddings peut être une chaîne JSON ou un objet
        if isinstance(face_embeddings, str):
            embeddings_json = face_embeddings
        else:
            embeddings_json = json.dumps(face_embeddings)
        
        password_hash = Student.hash_password(password)
        student_id = db.execute_query(
            query,
            (name, class_name, email, password_hash, embeddings_json),
        )
        if student_id is None:
            raise RuntimeError("Student registration failed while saving to the database")
        return student_id

    @staticmethod
    def update_password(student_id, new_password):
        """Set a student's password."""
        password_hash = Student.hash_password(new_password)
        db.execute_query(
            "UPDATE students SET password_hash = %s WHERE student_id = %s",
            (password_hash, student_id),
        )
        return True

    @staticmethod
    def authenticate(email, password):
        """Authenticate a student and return only their public profile."""
        student = db.fetch_one(
            """
            SELECT student_id, student_name, email, class, password_hash
            FROM students
            WHERE email = %s
            """,
            (email,),
        )
        if not student or not Student.verify_password(password, student.get("password_hash")):
            return None

        return {
            "student_id": student["student_id"],
            "student_name": student["student_name"],
            "email": student["email"],
            "class": student["class"],
        }
    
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
    
    @staticmethod
    def update(student_id, name=None, class_name=None, email=None, face_embeddings=None):
        """Mettre à jour un étudiant"""
        updates = []
        params = []
        
        if name is not None:
            updates.append("student_name = %s")
            params.append(name)
        if class_name is not None:
            updates.append("class = %s")
            params.append(class_name)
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
        return True

    @staticmethod
    def clear_face_profiles(student_id):
        """Remove the stored face embeddings and image hashes for a student."""
        query = "UPDATE students SET face_embeddings = %s WHERE student_id = %s"
        empty_face_data = json.dumps({"embeddings": [], "image_hashes": []})
        db.execute_query(query, (empty_face_data, student_id))
        return True
    
    @staticmethod
    def delete(student_id):
        """Supprimer un étudiant"""
        query = "DELETE FROM students WHERE student_id = %s"
        db.execute_query(query, (student_id,))
        return True
