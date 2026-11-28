from models.database import db

class Professor:
    """Model for professors"""
    
    @staticmethod
    def create(user_id: int, name: str, department: str = None, subject: str = None):
        """Create a new professor linked to a user"""
        query = """
            INSERT INTO professors (user_id, professor_name, department, subject)
            VALUES (%s, %s, %s, %s)
        """
        return db.execute_query(query, (user_id, name, department, subject))
    
    @staticmethod
    def get_by_id(professor_id: int):
        """Get professor by ID"""
        query = """
            SELECT p.professor_id, p.professor_name, u.email, p.department, p.subject, u.is_active, p.created_at
            FROM professors p
            JOIN users u ON p.user_id = u.user_id
            WHERE p.professor_id = %s
        """
        return db.fetch_one(query, (professor_id,))
    
    @staticmethod
    def get_by_email(email: str):
        """Get professor by email"""
        query = """
            SELECT p.professor_id, p.professor_name, u.email, p.department, p.subject, u.is_active, p.created_at
            FROM professors p
            JOIN users u ON p.user_id = u.user_id
            WHERE u.email = %s
        """
        return db.fetch_one(query, (email,))
    
    @staticmethod
    def get_all():
        """Get all professors"""
        query = """
            SELECT p.professor_id, p.professor_name, u.email, p.department, p.subject, u.is_active, p.created_at
            FROM professors p
            JOIN users u ON p.user_id = u.user_id
        """
        return db.fetch_all(query)
    
    @staticmethod
    def update(professor_id: int, name: str = None, email: str = None, 
               department: str = None, subject: str = None, is_active: bool = None):
        """Update professor (syncs users.full_name and users.email in the same transaction)"""
        conn = db.get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            try:
                cursor.execute("SELECT user_id FROM professors WHERE professor_id = %s", (professor_id,))
                prof = cursor.fetchone()
                if not prof:
                    return False
                user_id = prof["user_id"]
                
                user_updates = []
                user_params = []
                if name is not None:
                    user_updates.append("full_name = %s")
                    user_params.append(name)
                if email is not None:
                    user_updates.append("email = %s")
                    user_params.append(email)
                if is_active is not None:
                    user_updates.append("is_active = %s")
                    user_params.append(is_active)
                if user_updates:
                    user_params.append(user_id)
                    cursor.execute(f"UPDATE users SET {', '.join(user_updates)} WHERE user_id = %s", tuple(user_params))
                
                prof_updates = []
                prof_params = []
                if name is not None:
                    prof_updates.append("professor_name = %s")
                    prof_params.append(name)
                if department is not None:
                    prof_updates.append("department = %s")
                    prof_params.append(department)
                if subject is not None:
                    prof_updates.append("subject = %s")
                    prof_params.append(subject)
                if prof_updates:
                    prof_params.append(professor_id)
                    cursor.execute(f"UPDATE professors SET {', '.join(prof_updates)} WHERE professor_id = %s", tuple(prof_params))
                
                conn.commit()
                return True
            finally:
                cursor.close()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    
    @staticmethod
    def delete(professor_id: int):
        """Delete a professor by deleting the underlying user row (FK cascade removes professor)"""
        prof = db.fetch_one("SELECT user_id FROM professors WHERE professor_id = %s", (professor_id,))
        if not prof:
            return False
        db.execute_query("DELETE FROM users WHERE user_id = %s", (prof["user_id"],))
        return True
