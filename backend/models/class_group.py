from models.database import db


FILIERE_OPTIONS = {
    "CP": {
        "name": "Cycle préparatoire",
        "years": {
            "1": "Classe préparatoire 1",
            "2": "Classe préparatoire 2",
        },
    },
    "SDBDIA": {
        "name": "Sciences des Données, Big Data & Intelligence Artificielle",
        "years": {"1": "Année 1", "2": "Année 2", "3": "Année 3"},
    },
    "SITCN": {
        "name": "Sécurité IT et Confiance Numérique (Cybersecurity)",
        "years": {"1": "Année 1", "2": "Année 2", "3": "Année 3"},
    },
    "IL": {
        "name": "Ingénierie Logicielle (Software Engineering)",
        "years": {"1": "Année 1", "2": "Année 2", "3": "Année 3"},
    },
    "MGSI": {
        "name": "Management et Gouvernance des Systèmes d'Information",
        "years": {"1": "Année 1", "2": "Année 2", "3": "Année 3"},
    },
    "DEIS": {
        "name": "Data Engineering and Intelligent Systems",
        "years": {"1": "Year 1", "2": "Year 2", "3": "Year 3"},
    },
}


class ClassGroup:
    """Persistence for academic classes and their student/professor assignments."""

    @staticmethod
    def ensure_schema():
        statements = [
            """
            CREATE TABLE IF NOT EXISTS classes (
                class_id INT AUTO_INCREMENT PRIMARY KEY,
                class_name VARCHAR(255) NOT NULL,
                class_code VARCHAR(32) NOT NULL UNIQUE,
                filiere_code VARCHAR(16) NOT NULL,
                filiere_name VARCHAR(255) NOT NULL,
                year VARCHAR(8) NOT NULL,
                academic_term VARCHAR(32) NOT NULL DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS class_students (
                class_id INT NOT NULL,
                student_id INT NOT NULL UNIQUE,
                PRIMARY KEY (class_id, student_id),
                FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
                FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
            )
            """,
            """
            CREATE TABLE IF NOT EXISTS class_professors (
                class_id INT NOT NULL,
                professor_id INT NOT NULL,
                PRIMARY KEY (class_id, professor_id),
                FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
                FOREIGN KEY (professor_id) REFERENCES professors(professor_id) ON DELETE CASCADE
            )
            """,
            """
            INSERT IGNORE INTO class_students (class_id, student_id)
            SELECT c.class_id, s.student_id
            FROM students s
            JOIN classes c ON c.class_code = s.class
            WHERE s.class IS NOT NULL AND s.class <> ''
            """,
            """
            UPDATE students s
            JOIN class_students cs ON cs.student_id = s.student_id
            JOIN classes c ON c.class_id = cs.class_id
            SET s.class = c.class_code
            WHERE s.class <> c.class_code
            """,
        ]
        for statement in statements:
            db.execute_query(statement)

        if not db.fetch_one(
            """
            SELECT 1
            FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'students'
              AND INDEX_NAME = 'idx_students_class'
            LIMIT 1
            """
        ):
            db.execute_query(
                "CREATE INDEX idx_students_class ON students(class)"
            )

    @staticmethod
    def _format_class(row):
        year = row["year"]
        filiere = FILIERE_OPTIONS.get(row["filiere_code"])
        year_label = filiere["years"].get(year, year) if filiere else year
        return {
            "id": row["class_id"],
            "name": row["class_name"],
            "code": row["class_code"],
            "filiere_code": row["filiere_code"],
            "filiere_name": row["filiere_name"],
            "year": year_label,
            "term": row["academic_term"],
            "student_ids": [],
            "professor_ids": [],
        }

    @staticmethod
    def _load_classes(class_id=None):
        where_clause = "WHERE class_id = %s" if class_id is not None else ""
        params = (class_id,) if class_id is not None else None

        class_rows = db.fetch_all(
            f"""
            SELECT class_id, class_name, class_code, filiere_code,
                   filiere_name, year, academic_term
            FROM classes
            {where_clause}
            ORDER BY filiere_code, year, class_id
            """,
            params,
        ) or []
        if not class_rows:
            return []

        classes_by_id = {
            row["class_id"]: ClassGroup._format_class(row) for row in class_rows
        }

        queries = (
            ("class_students", "student_id", "student_ids"),
            ("class_professors", "professor_id", "professor_ids"),
        )
        for table_name, id_col, target_key in queries:
            rows = db.fetch_all(
                f"SELECT class_id, {id_col} FROM {table_name} {where_clause} ORDER BY class_id, {id_col}",
                params,
            ) or []
            seen_by_class: dict[int, set[int]] = {}
            for row in rows:
                cid = row["class_id"]
                item_id = row[id_col]
                if cid in classes_by_id and item_id is not None:
                    seen = seen_by_class.setdefault(cid, set())
                    if item_id not in seen:
                        seen.add(item_id)
                        classes_by_id[cid][target_key].append(item_id)

        return list(classes_by_id.values())

    @staticmethod
    def get_all():
        return ClassGroup._load_classes()

    @staticmethod
    def get_by_id(class_id):
        classes = ClassGroup._load_classes(class_id=class_id)
        return classes[0] if classes else None

    @staticmethod
    def get_attendance_options(user_id, role):
        if role == "admin":
            query = """
                SELECT c.class_id AS id, c.class_name AS name,
                       c.class_code AS code, COUNT(DISTINCT cs.student_id) AS student_count
                FROM classes c
                JOIN class_students cs ON cs.class_id = c.class_id
                GROUP BY c.class_id, c.class_name, c.class_code
                ORDER BY c.class_name
            """
            return db.fetch_all(query)

        query = """
            SELECT c.class_id AS id, c.class_name AS name,
                   c.class_code AS code, COUNT(DISTINCT cs.student_id) AS student_count
            FROM classes c
            JOIN class_students cs ON cs.class_id = c.class_id
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            WHERE p.user_id = %s
            GROUP BY c.class_id, c.class_name, c.class_code
            ORDER BY c.class_name
        """
        return db.fetch_all(query, (user_id,))

    @staticmethod
    def get_attendance_class(class_id, user_id, role):
        if role == "admin":
            class_row = db.fetch_one(
                """
                SELECT class_id, class_name, class_code
                FROM classes
                WHERE class_id = %s
                """,
                (class_id,),
            )
        else:
            class_row = db.fetch_one(
                """
                SELECT c.class_id, c.class_name, c.class_code
                FROM classes c
                JOIN class_professors cp ON cp.class_id = c.class_id
                JOIN professors p ON p.professor_id = cp.professor_id
                WHERE c.class_id = %s AND p.user_id = %s
                """,
                (class_id, user_id),
            )
        if not class_row:
            return None

        students = db.fetch_all(
            """
            SELECT s.*
            FROM students s
            JOIN class_students cs ON cs.student_id = s.student_id
            WHERE cs.class_id = %s
            ORDER BY s.student_name
            """,
            (class_id,),
        )
        return {"class": class_row, "students": students}

    @staticmethod
    def professor_teaches_class_code(user_id, class_code):
        return db.fetch_one(
            """
            SELECT 1
            FROM classes c
            JOIN class_professors cp ON cp.class_id = c.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            WHERE p.user_id = %s AND c.class_code = %s
            """,
            (user_id, class_code),
        ) is not None

    @staticmethod
    def professor_teaches_student(user_id, student_id):
        return db.fetch_one(
            """
            SELECT 1
            FROM class_students cs
            JOIN class_professors cp ON cp.class_id = cs.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            WHERE p.user_id = %s AND cs.student_id = %s
            """,
            (user_id, student_id),
        ) is not None

    @staticmethod
    def get_professor_student_ids(user_id):
        rows = db.fetch_all(
            """
            SELECT DISTINCT cs.student_id
            FROM class_students cs
            JOIN class_professors cp ON cp.class_id = cs.class_id
            JOIN professors p ON p.professor_id = cp.professor_id
            WHERE p.user_id = %s
            """,
            (user_id,),
        )
        return {r["student_id"] for r in (rows or [])}

    @staticmethod
    def create(filiere_code, year, academic_term=""):
        filiere = FILIERE_OPTIONS.get(filiere_code)
        if not filiere or year not in filiere["years"]:
            raise ValueError("Select a valid filière and year")

        year_label = filiere["years"][year]
        class_code = f"{filiere_code}-{year}"
        class_name = (
            year_label
            if filiere_code == "CP"
            else f"{filiere['name']} - {year_label}"
        )

        try:
            class_id = db.execute_query(
                """
                INSERT INTO classes
                    (class_name, class_code, filiere_code, filiere_name, year, academic_term)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (class_name, class_code, filiere_code, filiere["name"], year, academic_term),
            )
        except Exception as e:
            if getattr(e, "errno", None) == 1062:
                raise ValueError("This filière and year already has a class") from e
            raise

        return {
            "id": class_id,
            "name": class_name,
            "code": class_code,
            "filiere_code": filiere_code,
            "filiere_name": filiere["name"],
            "year": year_label,
            "term": academic_term,
            "student_ids": [],
            "professor_ids": [],
        }

    @staticmethod
    def update_assignments(class_id, student_ids, professor_ids):
        class_row = db.fetch_one(
            "SELECT class_id, class_code FROM classes WHERE class_id = %s",
            (class_id,),
        )
        if not class_row:
            raise LookupError("Class not found")
        class_code = class_row["class_code"]

        student_rows = db.fetch_all(
            "SELECT student_id FROM class_students WHERE class_id = %s",
            (class_id,),
        )
        previous_student_ids = {row["student_id"] for row in student_rows}

        if student_ids:
            placeholders = ", ".join(["%s"] * len(student_ids))
            found_students = db.fetch_all(
                f"SELECT student_id FROM students WHERE student_id IN ({placeholders})",
                tuple(student_ids),
            )
            found_student_ids = {row["student_id"] for row in found_students}
            if found_student_ids != set(student_ids):
                raise ValueError("One or more selected students do not exist")

        if professor_ids:
            placeholders = ", ".join(["%s"] * len(professor_ids))
            found_profs = db.fetch_all(
                f"SELECT professor_id FROM professors WHERE professor_id IN ({placeholders})",
                tuple(professor_ids),
            )
            found_professor_ids = {row["professor_id"] for row in found_profs}
            if found_professor_ids != set(professor_ids):
                raise ValueError("One or more selected professors do not exist")

        conn = db.get_connection()
        try:
            cursor = conn.cursor()
            try:
                removed_student_ids = previous_student_ids - set(student_ids)
                if removed_student_ids:
                    placeholders = ", ".join(["%s"] * len(removed_student_ids))
                    cursor.execute(
                        f"UPDATE students SET class = '' WHERE student_id IN ({placeholders}) AND class = %s",
                        (*removed_student_ids, class_code),
                    )

                cursor.execute("DELETE FROM class_students WHERE class_id = %s", (class_id,))
                if student_ids:
                    placeholders = ", ".join(["%s"] * len(student_ids))
                    cursor.execute(
                        f"DELETE FROM class_students WHERE student_id IN ({placeholders})",
                        tuple(student_ids),
                    )
                    cursor.executemany(
                        "INSERT INTO class_students (class_id, student_id) VALUES (%s, %s)",
                        [(class_id, student_id) for student_id in student_ids],
                    )
                    cursor.execute(
                        f"UPDATE students SET class = %s WHERE student_id IN ({placeholders})",
                        (class_code, *student_ids),
                    )
                cursor.execute("DELETE FROM class_professors WHERE class_id = %s", (class_id,))
                if professor_ids:
                    cursor.executemany(
                        "INSERT INTO class_professors (class_id, professor_id) VALUES (%s, %s)",
                        [(class_id, professor_id) for professor_id in professor_ids],
                    )
                conn.commit()
            finally:
                cursor.close()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

        from models.student import _invalidate_face_cache
        _invalidate_face_cache()

        return ClassGroup.get_by_id(class_id)

    @staticmethod
    def set_professor_classes(professor_id, class_ids):
        if len(class_ids) != len(set(class_ids)):
            raise ValueError("A class can only be selected once")

        conn = db.get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            try:
                cursor.execute(
                    "SELECT professor_id FROM professors WHERE professor_id = %s",
                    (professor_id,),
                )
                if not cursor.fetchone():
                    raise LookupError("Professor not found")

                if class_ids:
                    placeholders = ", ".join(["%s"] * len(class_ids))
                    cursor.execute(
                        f"SELECT class_id FROM classes WHERE class_id IN ({placeholders})",
                        tuple(class_ids),
                    )
                    found_class_ids = {row["class_id"] for row in cursor.fetchall()}
                    if found_class_ids != set(class_ids):
                        raise ValueError("One or more selected classes do not exist")

                cursor.execute(
                    "DELETE FROM class_professors WHERE professor_id = %s",
                    (professor_id,),
                )
                if class_ids:
                    cursor.executemany(
                        """
                        INSERT INTO class_professors (class_id, professor_id)
                        VALUES (%s, %s)
                        """,
                        [(class_id, professor_id) for class_id in class_ids],
                    )
                conn.commit()
            finally:
                cursor.close()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
