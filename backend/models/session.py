from models.database import db


class Session:
    """Persistence and statistics for course sessions."""

    @staticmethod
    def ensure_schema():
        db.execute_query(
            """
            CREATE TABLE IF NOT EXISTS app_migrations (
                migration_key VARCHAR(100) PRIMARY KEY,
                applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        manually_set = db.fetch_one(
            """
            SELECT 1
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'attendance'
              AND COLUMN_NAME = 'manually_set'
            """
        )
        if not manually_set:
            db.execute_query(
                "ALTER TABLE attendance ADD COLUMN manually_set BOOLEAN NOT NULL DEFAULT FALSE"
            )

        connection = db.get_connection()
        try:
            cursor = connection.cursor(dictionary=True)
            try:
                cursor.execute(
                    "UPDATE sessions SET course_name = '' WHERE course_name IS NULL"
                )
                cursor.execute("UPDATE sessions SET class = '' WHERE class IS NULL")
                cursor.execute(
                    "SELECT migration_key FROM app_migrations "
                    "WHERE migration_key = 'remove_python_ia_seed'"
                )
                if not cursor.fetchone():
                    cursor.execute(
                        """
                        DELETE FROM sessions
                        WHERE course_name = 'Python & IA' AND class = 'GI-2A'
                        """
                    )
                    cursor.execute(
                        "INSERT INTO app_migrations (migration_key) "
                        "VALUES ('remove_python_ia_seed')"
                    )
                cursor.execute(
                    """
                    SELECT
                        GROUP_CONCAT(a.attendance_id ORDER BY a.attendance_id) AS attendance_ids,
                        COUNT(DISTINCT j.justification_id) AS justification_count
                    FROM attendance a
                    JOIN sessions s ON s.session_id = a.session_id
                    LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
                    GROUP BY s.session_date, s.course_name, s.class, a.student_id
                    HAVING COUNT(DISTINCT a.attendance_id) > 1
                    """
                )
                for duplicate in cursor.fetchall():
                    if duplicate["justification_count"] > 1:
                        raise RuntimeError(
                            "Attendance migration stopped: duplicate attendance records "
                            f"{duplicate['attendance_ids']} have conflicting justifications"
                        )

                cursor.execute(
                    """
                    SELECT
                        MIN(session_id) AS keep_id,
                        GROUP_CONCAT(session_id ORDER BY session_id) AS session_ids
                    FROM sessions
                    GROUP BY session_date, course_name, class
                    HAVING COUNT(*) > 1
                    """
                )
                for duplicate in cursor.fetchall():
                    keep_id = duplicate["keep_id"]
                    session_ids = [int(value) for value in duplicate["session_ids"].split(",")]
                    for duplicate_id in session_ids:
                        if duplicate_id == keep_id:
                            continue
                        cursor.execute(
                            "UPDATE attendance SET session_id = %s WHERE session_id = %s",
                            (keep_id, duplicate_id),
                        )
                        cursor.execute(
                            "DELETE FROM sessions WHERE session_id = %s",
                            (duplicate_id,),
                        )

                cursor.execute(
                    """
                    SELECT
                        session_id,
                        student_id,
                        GROUP_CONCAT(attendance_id ORDER BY attendance_id) AS attendance_ids
                    FROM attendance
                    GROUP BY session_id, student_id
                    HAVING COUNT(*) > 1
                    """
                )
                for duplicate in cursor.fetchall():
                    attendance_ids = [
                        int(value) for value in duplicate["attendance_ids"].split(",")
                    ]
                    keep_id, *duplicate_ids = attendance_ids
                    placeholders = ", ".join(["%s"] * len(attendance_ids))
                    cursor.execute(
                        f"""
                        SELECT attendance_id, status, manually_set
                        FROM attendance
                        WHERE attendance_id IN ({placeholders})
                        ORDER BY attendance_id
                        """,
                        tuple(attendance_ids),
                    )
                    records = cursor.fetchall()
                    manual_records = [row for row in records if row["manually_set"]]
                    if manual_records:
                        status = manual_records[0]["status"]
                        is_manually_set = True
                    else:
                        status = (
                            "present"
                            if any(row["status"] == "present" for row in records)
                            else "absent"
                        )
                        is_manually_set = False

                    cursor.execute(
                        f"""
                        UPDATE justifications
                        SET attendance_id = %s
                        WHERE attendance_id IN ({", ".join(["%s"] * len(duplicate_ids))})
                        """,
                        (keep_id, *duplicate_ids),
                    )
                    cursor.execute(
                        """
                        UPDATE attendance
                        SET status = %s, manually_set = %s
                        WHERE attendance_id = %s
                        """,
                        (status, is_manually_set, keep_id),
                    )
                    cursor.execute(
                        f"DELETE FROM attendance WHERE attendance_id IN "
                        f"({', '.join(['%s'] * len(duplicate_ids))})",
                        tuple(duplicate_ids),
                    )

                connection.commit()
            finally:
                cursor.close()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

        nullable_columns = db.fetch_all(
            """
            SELECT COLUMN_NAME
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'sessions'
              AND COLUMN_NAME IN ('course_name', 'class')
              AND IS_NULLABLE = 'YES'
            """
        )
        if nullable_columns:
            db.execute_query(
                "ALTER TABLE sessions MODIFY course_name VARCHAR(100) NOT NULL, "
                "MODIFY class VARCHAR(50) NOT NULL"
            )
        if not db.fetch_one(
            """
            SELECT 1
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'sessions'
              AND INDEX_NAME = 'uq_session'
            LIMIT 1
            """
        ):
            db.execute_query(
                "ALTER TABLE sessions ADD UNIQUE KEY uq_session "
                "(session_date, course_name, class)"
            )
        if not db.fetch_one(
            """
            SELECT 1
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'attendance'
              AND INDEX_NAME = 'uq_attendance'
            LIMIT 1
            """
        ):
            db.execute_query(
                "ALTER TABLE attendance ADD UNIQUE KEY uq_attendance "
                "(session_id, student_id)"
            )
        if not db.fetch_one(
            """
            SELECT 1
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'sessions'
              AND INDEX_NAME = 'idx_sessions_class'
            LIMIT 1
            """
        ):
            db.execute_query(
                "CREATE INDEX idx_sessions_class ON sessions(class)"
            )

    @staticmethod
    def create(session_date, course_name, class_name):
        existing = db.fetch_one(
            """
            SELECT session_id FROM sessions
            WHERE session_date = %s AND course_name = %s AND class = %s
            LIMIT 1
            """,
            (session_date, course_name, class_name),
        )
        if existing:
            return existing["session_id"]

        try:
            return db.execute_query(
                """
                INSERT INTO sessions (session_date, course_name, class)
                VALUES (%s, %s, %s)
                """,
                (session_date, course_name, class_name),
            )
        except Exception as error:
            if getattr(error, "errno", None) != 1062:
                raise
            existing = db.fetch_one(
                """
                SELECT session_id FROM sessions
                WHERE session_date = %s AND course_name = %s AND class = %s
                LIMIT 1
                """,
                (session_date, course_name, class_name),
            )
            if existing:
                return existing["session_id"]
            raise

    @staticmethod
    def get_by_id(session_id):
        return db.fetch_one("SELECT * FROM sessions WHERE session_id = %s", (session_id,))

    @staticmethod
    def _session_statistics_query():
        return """
            SELECT
                s.session_id, s.session_date, s.course_name, s.class, s.created_at,
                COUNT(a.attendance_id) AS total_students,
                COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
                COALESCE(SUM(
                    CASE WHEN a.status = 'absent'
                              AND (j.status IS NULL OR j.status <> 'approved')
                         THEN 1 ELSE 0 END
                ), 0) AS absent_count,
                COALESCE(SUM(
                    CASE WHEN a.status = 'absent' AND j.status = 'approved'
                         THEN 1 ELSE 0 END
                ), 0) AS excused_count,
                ROUND(COALESCE(
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(
                        COUNT(a.attendance_id) - SUM(
                            CASE WHEN a.status = 'absent' AND j.status = 'approved'
                                 THEN 1 ELSE 0 END
                        ),
                        0
                    ),
                    100.0
                ), 1) AS attendance_rate
            FROM sessions s
            LEFT JOIN attendance a ON s.session_id = a.session_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
        """

    @staticmethod
    def get_all():
        query = (
            Session._session_statistics_query()
            + """
            GROUP BY s.session_id, s.session_date, s.course_name, s.class, s.created_at
            ORDER BY s.session_date DESC, s.session_id DESC
            """
        )
        return db.fetch_all(query)

    @staticmethod
    def get_by_professor(user_id):
        query = (
            """
            SELECT
                s.session_id, s.session_date, s.course_name, s.class, s.created_at,
                COUNT(a.attendance_id) AS total_students,
                COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
                COALESCE(SUM(
                    CASE WHEN a.status = 'absent'
                              AND (j.status IS NULL OR j.status <> 'approved')
                         THEN 1 ELSE 0 END
                ), 0) AS absent_count,
                COALESCE(SUM(
                    CASE WHEN a.status = 'absent' AND j.status = 'approved'
                         THEN 1 ELSE 0 END
                ), 0) AS excused_count,
                ROUND(COALESCE(
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0
                    / NULLIF(
                        COUNT(a.attendance_id) - SUM(
                            CASE WHEN a.status = 'absent' AND j.status = 'approved'
                                 THEN 1 ELSE 0 END
                        ),
                        0
                    ),
                    100.0
                ), 1) AS attendance_rate
            FROM sessions s
            JOIN classes c ON c.class_code = s.class
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            LEFT JOIN attendance a ON s.session_id = a.session_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE p.user_id = %s
            GROUP BY s.session_id, s.session_date, s.course_name, s.class, s.created_at
            ORDER BY s.session_date DESC, s.session_id DESC
            """
        )
        return db.fetch_all(query, (user_id,))

    @staticmethod
    def get_by_class(class_name):
        return db.fetch_all(
            "SELECT * FROM sessions WHERE class = %s ORDER BY session_date DESC, session_id DESC",
            (class_name,),
        )

    @staticmethod
    def get_by_date(session_date):
        return db.fetch_all(
            "SELECT * FROM sessions WHERE session_date = %s ORDER BY session_id DESC",
            (session_date,),
        )


class Attendance:
    """Persistence and scan reconciliation for attendance records."""

    @staticmethod
    def create(session_id, student_id, status):
        existing = db.fetch_one(
            """
            SELECT attendance_id, status, manually_set
            FROM attendance
            WHERE session_id = %s AND student_id = %s
            """,
            (session_id, student_id),
        )
        if existing:
            if not existing["manually_set"] and not (
                existing["status"] == "present" and status == "absent"
            ):
                Attendance.update_status(existing["attendance_id"], status)
            return existing["attendance_id"]

        try:
            return db.execute_query(
                """
                INSERT INTO attendance (session_id, student_id, status)
                VALUES (%s, %s, %s)
                """,
                (session_id, student_id, status),
            )
        except Exception as error:
            if getattr(error, "errno", None) != 1062:
                raise
            existing = db.fetch_one(
                """
                SELECT attendance_id FROM attendance
                WHERE session_id = %s AND student_id = %s
                """,
                (session_id, student_id),
            )
            if existing:
                return existing["attendance_id"]
            raise

    @staticmethod
    def record_scan_result(session_id, student_id, status):
        for attempt in range(2):
            connection = db.get_connection()
            try:
                cursor = connection.cursor(dictionary=True)
                try:
                    cursor.execute(
                        """
                        SELECT attendance_id, status, manually_set
                        FROM attendance
                        WHERE session_id = %s AND student_id = %s
                        FOR UPDATE
                        """,
                        (session_id, student_id),
                    )
                    existing = cursor.fetchone()
                    if existing:
                        action = "unchanged"
                        effective_status = existing["status"]
                        if (
                            not existing["manually_set"]
                            and existing["status"] == "absent"
                            and status == "present"
                        ):
                            cursor.execute(
                                """
                                UPDATE attendance
                                SET status = 'present'
                                WHERE attendance_id = %s AND manually_set = FALSE
                                """,
                                (existing["attendance_id"],),
                            )
                            effective_status = "present"
                            action = "upgraded"
                        connection.commit()
                        return existing["attendance_id"], effective_status, action

                    try:
                        cursor.execute(
                            """
                            INSERT INTO attendance (session_id, student_id, status)
                            VALUES (%s, %s, %s)
                            """,
                            (session_id, student_id, status),
                        )
                    except Exception as error:
                        connection.rollback()
                        if getattr(error, "errno", None) == 1062 and attempt == 0:
                            continue
                        raise
                    attendance_id = cursor.lastrowid
                    connection.commit()
                    return attendance_id, status, "created"
                finally:
                    cursor.close()
            finally:
                connection.close()
        raise RuntimeError("Could not reconcile attendance after duplicate insert")

    @staticmethod
    def record_scan_results_bulk(session_id, items):
        if not items:
            return []

        unique_student_ids = list(dict.fromkeys(student_id for student_id, _ in items))
        student_placeholders = ", ".join(["%s"] * len(unique_student_ids))
        lock_params = (session_id, *unique_student_ids)

        for attempt in range(2):
            connection = db.get_connection()
            try:
                cursor = connection.cursor(dictionary=True)
                try:
                    cursor.execute(
                        f"""
                        SELECT attendance_id, student_id, status, manually_set
                        FROM attendance
                        WHERE session_id = %s AND student_id IN ({student_placeholders})
                        FOR UPDATE
                        """,
                        lock_params,
                    )
                    existing_by_student = {
                        row["student_id"]: dict(row)
                        for row in (cursor.fetchall() or [])
                    }

                    to_insert = []
                    to_upgrade = []
                    results = [None] * len(items)
                    seen_inserts = {}

                    for idx, (student_id, target_status) in enumerate(items):
                        existing = existing_by_student.get(student_id)
                        if existing:
                            action = "unchanged"
                            effective_status = existing["status"]
                            if (
                                not existing["manually_set"]
                                and existing["status"] == "absent"
                                and target_status == "present"
                            ):
                                to_upgrade.append((existing["attendance_id"],))
                                existing["status"] = "present"
                                effective_status = "present"
                                action = "upgraded"
                            results[idx] = (
                                existing["attendance_id"],
                                effective_status,
                                action,
                            )
                        elif student_id in seen_inserts:
                            insert_pos, prev_status = seen_inserts[student_id]
                            effective = (
                                "present"
                                if prev_status == "present" or target_status == "present"
                                else "absent"
                            )
                            seen_inserts[student_id] = (insert_pos, effective)
                            to_insert[insert_pos] = (session_id, student_id, effective)
                            results[idx] = ("__DUP__", student_id)
                        else:
                            insert_pos = len(to_insert)
                            seen_inserts[student_id] = (insert_pos, target_status)
                            to_insert.append((session_id, student_id, target_status))
                            results[idx] = ("__NEW__", student_id)

                    if to_insert:
                        try:
                            cursor.executemany(
                                """
                                INSERT INTO attendance (session_id, student_id, status)
                                VALUES (%s, %s, %s)
                                """,
                                to_insert,
                            )
                        except Exception as error:
                            connection.rollback()
                            if getattr(error, "errno", None) == 1062 and attempt == 0:
                                continue
                            raise

                        inserted_sids = [row[1] for row in to_insert]
                        placeholders = ", ".join(["%s"] * len(inserted_sids))
                        cursor.execute(
                            f"""
                            SELECT attendance_id, student_id, status
                            FROM attendance
                            WHERE session_id = %s AND student_id IN ({placeholders})
                            """,
                            (session_id, *inserted_sids),
                        )
                        inserted_map = {
                            row["student_id"]: row for row in (cursor.fetchall() or [])
                        }
                        for idx, entry in enumerate(results):
                            if isinstance(entry, tuple) and entry[0] == "__NEW__":
                                row = inserted_map[entry[1]]
                                results[idx] = (row["attendance_id"], row["status"], "created")
                            elif isinstance(entry, tuple) and entry[0] == "__DUP__":
                                row = inserted_map[entry[1]]
                                results[idx] = (row["attendance_id"], row["status"], "unchanged")

                    if to_upgrade:
                        cursor.executemany(
                            """
                            UPDATE attendance
                            SET status = 'present'
                            WHERE attendance_id = %s AND manually_set = FALSE
                            """,
                            to_upgrade,
                        )

                    connection.commit()
                    return results
                finally:
                    cursor.close()
            finally:
                connection.close()
        raise RuntimeError("Could not reconcile bulk attendance after duplicate insert")

    @staticmethod
    def get_by_session(session_id):
        return db.fetch_all(
            """
            SELECT a.*, s.student_name, s.email, j.status AS justification_status
            FROM attendance a
            JOIN students s ON a.student_id = s.student_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE a.session_id = %s
            ORDER BY s.student_name ASC, a.attendance_id ASC
            """,
            (session_id,),
        )

    @staticmethod
    def get_by_student(student_id):
        return db.fetch_all(
            """
            SELECT a.*, s.session_date, s.course_name, s.class,
                   j.status AS justification_status
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE a.student_id = %s
            ORDER BY s.session_date DESC, s.session_id DESC
            """,
            (student_id,),
        )

    @staticmethod
    def get_by_student_and_professor(student_id, user_id):
        return db.fetch_all(
            """
            SELECT a.*, s.session_date, s.course_name, s.class,
                   j.status AS justification_status
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            JOIN classes c ON c.class_code = s.class
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE a.student_id = %s AND p.user_id = %s
            ORDER BY s.session_date DESC, s.session_id DESC
            """,
            (student_id, user_id),
        )

    @staticmethod
    def get_with_session(attendance_id):
        return db.fetch_one(
            """
            SELECT a.student_id, a.status, s.course_name, s.session_date
            FROM attendance a
            JOIN sessions s ON s.session_id = a.session_id
            WHERE a.attendance_id = %s
            """,
            (attendance_id,),
        )

    @staticmethod
    def update_status(attendance_id, status, manually_set=False):
        db.execute_query(
            """
            UPDATE attendance
            SET status = %s, manually_set = %s
            WHERE attendance_id = %s
            """,
            (status, manually_set, attendance_id),
        )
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
