from models.database import db
from core.security import hash_password
import json

class Student:
    """Modèle pour les étudiants"""

    @staticmethod
    def create(name, class_name, email, face_embeddings, password):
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
                cursor.execute(student_query, (user_id, name, class_name, email, embeddings_json))
                student_id = cursor.lastrowid

                conn.commit()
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
