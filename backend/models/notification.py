from typing import List, Dict, Any, Tuple
from models.database import db

class Notification:
    """Modèle et opérations pour les notifications"""

    @staticmethod
    def ensure_schema():
        query = """
        CREATE TABLE IF NOT EXISTS notifications (
            notification_id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            type VARCHAR(40) NOT NULL,
            title VARCHAR(150) NOT NULL,
            message VARCHAR(500) NOT NULL,
            link VARCHAR(255) NULL,
            entity_type VARCHAR(30) NULL,
            entity_id INT NULL,
            is_read BOOLEAN NOT NULL DEFAULT FALSE,
            read_at TIMESTAMP NULL DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
            UNIQUE KEY uq_notif_event (user_id, type, entity_type, entity_id),
            INDEX idx_notif_user (user_id, is_read, created_at)
        )
        """
        db.execute_query(query)

    @staticmethod
    def create_many(rows: List[Tuple]) -> int:
        if not rows:
            return 0
        conn = db.get_connection()
        try:
            cursor = conn.cursor()
            try:
                query = """
                    INSERT IGNORE INTO notifications 
                    (user_id, type, title, message, link, entity_type, entity_id)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                """
                cursor.executemany(query, rows)
                conn.commit()
                return cursor.rowcount
            finally:
                cursor.close()
        finally:
            conn.close()

    @staticmethod
    def user_ids_for_students(student_ids: List[int]) -> Dict[int, int]:
        if not student_ids:
            return {}
        placeholders = ", ".join(["%s"] * len(student_ids))
        query = f"SELECT student_id, user_id FROM students WHERE student_id IN ({placeholders}) AND user_id IS NOT NULL"
        rows = db.fetch_all(query, tuple(student_ids))
        if not rows:
            return {}
        return {row["student_id"]: row["user_id"] for row in rows}

    @staticmethod
    def admin_user_ids() -> List[int]:
        query = "SELECT user_id FROM users WHERE role = 'admin' AND is_active = TRUE"
        rows = db.fetch_all(query)
        if not rows:
            return []
        return [row["user_id"] for row in rows]


def notify_absences(session: dict, records: list):
    try:
        if not records:
            return
        course_name = session.get("course_name", "")
        session_date = session.get("session_date", "")
        student_ids = [r["student_id"] for r in records if "student_id" in r]
        student_user_map = Notification.user_ids_for_students(student_ids)
        rows = []
        for r in records:
            s_id = r.get("student_id")
            u_id = student_user_map.get(s_id)
            if u_id is not None:
                rows.append((
                    u_id,
                    "absence_recorded",
                    "Absence enregistrée",
                    f"Vous avez été marqué(e) absent(e) à {course_name} le {session_date}.",
                    "/student/attendance",
                    "attendance",
                    r.get("attendance_id")
                ))
        if rows:
            Notification.create_many(rows)
    except Exception as e:
        print(f"⚠️ notify_absences: {e}")


def retract_absence(attendance_id: int):
    try:
        query = "DELETE FROM notifications WHERE type = 'absence_recorded' AND entity_type = 'attendance' AND entity_id = %s"
        db.execute_query(query, (attendance_id,))
    except Exception as e:
        print(f"⚠️ retract_absence: {e}")


def retract_absences(attendance_ids: List[int]):
    ids = [aid for aid in (attendance_ids or []) if aid is not None]
    if not ids:
        return
    try:
        placeholders = ", ".join(["%s"] * len(ids))
        query = f"DELETE FROM notifications WHERE type = 'absence_recorded' AND entity_type = 'attendance' AND entity_id IN ({placeholders})"
        db.execute_query(query, tuple(ids))
    except Exception as e:
        print(f"⚠️ retract_absences: {e}")


def notify_justification_submitted(justification_id: int, student_name: str):
    try:
        admin_ids = Notification.admin_user_ids()
        if not admin_ids:
            return
        rows = [
            (
                admin_id,
                "justification_submitted",
                "Nouveau justificatif",
                f"{student_name} a déposé un justificatif d'absence.",
                "/admin/justifications",
                "justification",
                justification_id
            )
            for admin_id in admin_ids
        ]
        Notification.create_many(rows)
    except Exception as e:
        print(f"⚠️ notify_justification_submitted: {e}")


def notify_justification_decided(justification_id: int, student_id: int, approved: bool):
    try:
        student_user_map = Notification.user_ids_for_students([student_id])
        user_id = student_user_map.get(student_id)
        if user_id is None:
            return
        notif_type = "justification_validated" if approved else "justification_rejected"
        title = "Justificatif validé" if approved else "Justificatif refusé"
        message = "Votre justificatif a été validé." if approved else "Votre justificatif a été refusé."
        rows = [(
            user_id,
            notif_type,
            title,
            message,
            "/student/justifications",
            "justification",
            justification_id
        )]
        Notification.create_many(rows)
    except Exception as e:
        print(f"⚠️ notify_justification_decided: {e}")
