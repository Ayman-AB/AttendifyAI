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
        ]
        with db.get_cursor() as cursor:
            for statement in statements:
                cursor.execute(statement)
        db.connection.commit()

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
    def get_all():
        query = """
            SELECT c.class_id, c.class_name, c.class_code, c.filiere_code,
                   c.filiere_name, c.year, c.academic_term,
                   cs.student_id, cp.professor_id
            FROM classes c
            LEFT JOIN class_students cs ON cs.class_id = c.class_id
            LEFT JOIN class_professors cp ON cp.class_id = c.class_id
            ORDER BY c.filiere_code, c.year, c.class_id
        """
        with db.get_cursor(dictionary=True) as cursor:
            cursor.execute(query)
            rows = cursor.fetchall()

        classes_by_id = {}
        for row in rows:
            class_id = row["class_id"]
            if class_id not in classes_by_id:
                classes_by_id[class_id] = ClassGroup._format_class(row)
            class_group = classes_by_id[class_id]
            if row["student_id"] is not None and row["student_id"] not in class_group["student_ids"]:
                class_group["student_ids"].append(row["student_id"])
            if row["professor_id"] is not None and row["professor_id"] not in class_group["professor_ids"]:
                class_group["professor_ids"].append(row["professor_id"])
        return list(classes_by_id.values())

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
            with db.get_cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO classes
                        (class_name, class_code, filiere_code, filiere_name, year, academic_term)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (class_name, class_code, filiere_code, filiere["name"], year, academic_term),
                )
                class_id = cursor.lastrowid
            db.connection.commit()
        except Exception as e:
            db.connection.rollback()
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
        with db.get_cursor(dictionary=True) as cursor:
            cursor.execute(
                "SELECT class_id, class_code FROM classes WHERE class_id = %s",
                (class_id,),
            )
            class_row = cursor.fetchone()
            if not class_row:
                raise LookupError("Class not found")
            class_code = class_row["class_code"]
            cursor.execute(
                "SELECT student_id FROM class_students WHERE class_id = %s",
                (class_id,),
            )
            previous_student_ids = {row["student_id"] for row in cursor.fetchall()}

            if student_ids:
                placeholders = ", ".join(["%s"] * len(student_ids))
                cursor.execute(
                    f"SELECT student_id FROM students WHERE student_id IN ({placeholders})",
                    tuple(student_ids),
                )
                found_student_ids = {row["student_id"] for row in cursor.fetchall()}
                if found_student_ids != set(student_ids):
                    raise ValueError("One or more selected students do not exist")

            if professor_ids:
                placeholders = ", ".join(["%s"] * len(professor_ids))
                cursor.execute(
                    f"SELECT professor_id FROM professors WHERE professor_id IN ({placeholders})",
                    tuple(professor_ids),
                )
                found_professor_ids = {row["professor_id"] for row in cursor.fetchall()}
                if found_professor_ids != set(professor_ids):
                    raise ValueError("One or more selected professors do not exist")

        try:
            with db.get_cursor() as cursor:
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
            db.connection.commit()
        except Exception:
            db.connection.rollback()
            raise

        class_group = next(
            class_group for class_group in ClassGroup.get_all()
            if class_group["id"] == class_id
        )
        return class_group
