from models.database import db


class Justification:
    """Persistence for student absence justifications."""

    @staticmethod
    def ensure_schema():
        db.execute_query(
            """
            CREATE TABLE IF NOT EXISTS justifications (
                justification_id INT AUTO_INCREMENT PRIMARY KEY,
                attendance_id INT NOT NULL UNIQUE,
                student_id INT NOT NULL,
                reason VARCHAR(40) NOT NULL,
                explanation TEXT NOT NULL,
                evidence LONGBLOB NULL,
                evidence_filename VARCHAR(255) NULL,
                evidence_content_type VARCHAR(100) NULL,
                status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
                admin_response TEXT NULL,
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                reviewed_at TIMESTAMP NULL,
                reviewed_by INT NULL,
                FOREIGN KEY (attendance_id) REFERENCES attendance(attendance_id) ON DELETE CASCADE,
                FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
                FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
            )
            """
        )

    @staticmethod
    def get_student_absences(student_id):
        return db.fetch_all(
            """
            SELECT a.attendance_id, a.status AS attendance_status,
                   s.session_id, s.session_date,
                   s.course_name, s.class AS class_name,
                   j.justification_id, j.reason, j.explanation,
                   j.status AS justification_status, j.admin_response,
                   j.submitted_at, j.reviewed_at, j.evidence_filename
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE a.student_id = %s
              AND (a.status = 'absent' OR j.justification_id IS NOT NULL)
            ORDER BY s.session_date DESC, s.session_id DESC, a.attendance_id DESC
            """,
            (student_id,),
        )

    @staticmethod
    def get_admin_list():
        return db.fetch_all(
            """
            SELECT j.justification_id, j.attendance_id, j.student_id,
                   a.status AS attendance_status,
                   st.student_name, st.email AS student_email, st.class AS student_class,
                   s.session_date, s.course_name, s.class AS class_name,
                   j.reason, j.explanation, j.evidence_filename, j.status,
                   j.status AS justification_status,
                   j.admin_response, j.submitted_at, j.reviewed_at
            FROM justifications j
            JOIN students st ON st.student_id = j.student_id
            JOIN attendance a ON a.attendance_id = j.attendance_id
            JOIN sessions s ON s.session_id = a.session_id
            ORDER BY (j.status = 'pending') DESC, j.submitted_at DESC, j.justification_id DESC
            """
        )

    @staticmethod
    def get_for_attendance(attendance_id, student_id):
        return db.fetch_one(
            """
            SELECT attendance_id, student_id, status
            FROM attendance
            WHERE attendance_id = %s AND student_id = %s
            """,
            (attendance_id, student_id),
        )

    @staticmethod
    def create(attendance_id, student_id, reason, explanation, evidence, filename, content_type):
        try:
            return db.execute_query(
                """
                INSERT INTO justifications (
                    attendance_id, student_id, reason, explanation,
                    evidence, evidence_filename, evidence_content_type
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (attendance_id, student_id, reason, explanation, evidence, filename, content_type),
            )
        except Exception as error:
            if getattr(error, "errno", None) == 1062:
                raise ValueError("A justification has already been submitted for this absence") from error
            raise

    @staticmethod
    def get_by_id(justification_id):
        return db.fetch_one(
            """
            SELECT justification_id, student_id, evidence, evidence_filename,
                   evidence_content_type
            FROM justifications
            WHERE justification_id = %s
            """,
            (justification_id,),
        )

    @staticmethod
    def review(justification_id, status, admin_response, admin_user_id):
        connection = db.get_connection()
        try:
            cursor = connection.cursor(dictionary=True)
            try:
                cursor.execute(
                    "SELECT status FROM justifications WHERE justification_id = %s FOR UPDATE",
                    (justification_id,),
                )
                justification = cursor.fetchone()
                if not justification:
                    return "not_found"
                if justification["status"] != "pending":
                    return "already_reviewed"

                cursor.execute(
                    """
                    UPDATE justifications
                    SET status = %s, admin_response = %s,
                        reviewed_at = CURRENT_TIMESTAMP, reviewed_by = %s
                    WHERE justification_id = %s AND status = 'pending'
                    """,
                    (status, admin_response or None, admin_user_id, justification_id),
                )
                connection.commit()
                return "updated"
            finally:
                cursor.close()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
