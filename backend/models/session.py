from models.database import db

class Session:
    """Modèle pour les sessions/cours"""
    
    @staticmethod
    def create(session_date, course_name, class_name):
        """Créer une nouvelle session ou réutiliser une session existante identique pour la date"""
        existing = db.fetch_one(
            """
            SELECT session_id FROM sessions
            WHERE session_date = %s AND course_name = %s AND class = %s
            ORDER BY session_id DESC LIMIT 1
            """,
            (session_date, course_name, class_name),
        )
        if existing:
            return existing["session_id"]

        query = """
            INSERT INTO sessions (session_date, course_name, class)
            VALUES (%s, %s, %s)
        """
        session_id = db.execute_query(query, (session_date, course_name, class_name))
        return session_id
    
    @staticmethod
    def get_by_id(session_id):
        """Récupérer une session par ID"""
        query = "SELECT * FROM sessions WHERE session_id = %s"
        return db.fetch_one(query, (session_id,))
    
    @staticmethod
    def get_all():
        """Récupérer toutes les sessions avec statistiques"""
        query = """
            SELECT 
                s.session_id, s.session_date, s.course_name, s.class, s.created_at,
                COUNT(a.attendance_id) AS total_students,
                COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
                COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count,
                ROUND(COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(a.attendance_id), 0), 100.0), 1) AS attendance_rate
            FROM sessions s
            LEFT JOIN attendance a ON s.session_id = a.session_id
            GROUP BY s.session_id, s.session_date, s.course_name, s.class, s.created_at
            ORDER BY s.session_date DESC, s.session_id DESC
        """
        return db.fetch_all(query)

    @staticmethod
    def get_by_professor(user_id):
        """Récupérer les sessions d'un professeur avec statistiques"""
        query = """
            SELECT 
                s.session_id, s.session_date, s.course_name, s.class, s.created_at,
                COUNT(a.attendance_id) AS total_students,
                COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
                COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count,
                ROUND(COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(a.attendance_id), 0), 100.0), 1) AS attendance_rate
            FROM sessions s
            JOIN classes c ON c.class_code = s.class
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            LEFT JOIN attendance a ON s.session_id = a.session_id
            WHERE p.user_id = %s
            GROUP BY s.session_id, s.session_date, s.course_name, s.class, s.created_at
            ORDER BY s.session_date DESC, s.session_id DESC
        """
        return db.fetch_all(query, (user_id,))
    
    @staticmethod
    def get_by_class(class_name):
        """Récupérer les sessions d'une classe"""
        query = "SELECT * FROM sessions WHERE class = %s ORDER BY session_date DESC"
        return db.fetch_all(query, (class_name,))
    
    @staticmethod
    def get_by_date(session_date):
        """Récupérer les sessions d'une date"""
        query = "SELECT * FROM sessions WHERE session_date = %s"
        return db.fetch_all(query, (session_date,))

class Attendance:
    """Modèle pour les présences"""
    
    @staticmethod
    def create(session_id, student_id, status):
        """Enregistrer une présence (met à jour le statut si l'étudiant est déjà enregistré pour cette session)"""
        existing = db.fetch_one(
            "SELECT attendance_id FROM attendance WHERE session_id = %s AND student_id = %s",
            (session_id, student_id),
        )
        if existing:
            Attendance.update_status(existing["attendance_id"], status)
            return existing["attendance_id"]

        query = """
            INSERT INTO attendance (session_id, student_id, status)
            VALUES (%s, %s, %s)
        """
        attendance_id = db.execute_query(query, (session_id, student_id, status))
        return attendance_id
    
    @staticmethod
    def get_by_session(session_id):
        """Récupérer les présences d'une session"""
        query = """
            SELECT a.*, s.student_name, s.email 
            FROM attendance a
            JOIN students s ON a.student_id = s.student_id
            WHERE a.session_id = %s
        """
        return db.fetch_all(query, (session_id,))
    
    @staticmethod
    def get_by_student(student_id):
        """Récupérer l'historique de présence d'un étudiant"""
        query = """
            SELECT a.*, s.session_date, s.course_name, s.class
            FROM attendance a
            JOIN sessions s ON a.session_id = s.session_id
            WHERE a.student_id = %s
            ORDER BY s.session_date DESC
        """
        return db.fetch_all(query, (student_id,))
    
    @staticmethod
    def get_by_student_and_professor(student_id, user_id):
        query = """
            SELECT a.*, s.session_date, s.course_name, s.class
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            JOIN classes c ON c.class_code = s.class
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            WHERE a.student_id = %s AND p.user_id = %s
            ORDER BY s.session_date DESC
        """
        return db.fetch_all(query, (student_id, user_id))

    @staticmethod
    def get_with_session(attendance_id):
        """Récupérer une présence avec les informations de session"""
        query = """
            SELECT a.student_id, a.status, s.course_name, s.session_date 
            FROM attendance a 
            JOIN sessions s ON s.session_id = a.session_id 
            WHERE a.attendance_id = %s
        """
        return db.fetch_one(query, (attendance_id,))

    @staticmethod
    def update_status(attendance_id, status):
        """Mettre à jour le statut de présence"""
        query = "UPDATE attendance SET status = %s WHERE attendance_id = %s"
        db.execute_query(query, (status, attendance_id))
        return True

    @staticmethod
    def get_session_class(attendance_id):
        return db.fetch_one(
            """
            SELECT s.class
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            WHERE a.attendance_id = %s
            """,
            (attendance_id,),
        )
