import os
import unittest
from datetime import date
from uuid import uuid4

from config import get_settings
from models.database import db
from models.session import Attendance, Session


RUN_MYSQL_TESTS = os.environ.get("ATTENDIFY_RUN_MYSQL_TESTS") == "1"


@unittest.skipUnless(
    RUN_MYSQL_TESTS,
    "Set ATTENDIFY_RUN_MYSQL_TESTS=1 and ATTENDIFY_TEST_MYSQL_DATABASE to enable",
)
class AttendanceMySQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        settings = get_settings()
        test_database = os.environ.get("ATTENDIFY_TEST_MYSQL_DATABASE")
        if not test_database or settings.mysql_database != test_database:
            raise RuntimeError(
                "The configured MySQL database must exactly match "
                "ATTENDIFY_TEST_MYSQL_DATABASE"
            )
        if not test_database.endswith("_test"):
            raise RuntimeError("The MySQL integration database name must end with '_test'")
        if db.pool is None and not db.connect():
            raise RuntimeError("Could not connect to the configured MySQL integration database")
        Session.ensure_schema()

    def setUp(self):
        self.student_email = f"attendance-test-{uuid4().hex}@example.invalid"
        self.class_name = f"TEST-{uuid4().hex[:12]}"
        self.course_name = f"attendance-{uuid4().hex[:16]}"
        self.student_id = db.execute_query(
            """
            INSERT INTO students (student_name, class, email, face_embeddings)
            VALUES (%s, %s, %s, %s)
            """,
            ("Attendance Integration Test", self.class_name, self.student_email, "{}"),
        )
        self.session_id = Session.create(date.today(), self.course_name, self.class_name)

    def tearDown(self):
        db.execute_query("DELETE FROM students WHERE student_id = %s", (self.student_id,))
        db.execute_query("DELETE FROM sessions WHERE session_id = %s", (self.session_id,))

    def test_double_scan_reuses_record_and_unique_key_rejects_duplicate(self):
        first = Attendance.record_scan_result(self.session_id, self.student_id, "absent")
        second = Attendance.record_scan_result(self.session_id, self.student_id, "absent")
        upgraded = Attendance.record_scan_result(self.session_id, self.student_id, "present")
        regressed = Attendance.record_scan_result(self.session_id, self.student_id, "absent")

        self.assertEqual(first, (first[0], "absent", "created"))
        self.assertEqual(second, (first[0], "absent", "unchanged"))
        self.assertEqual(upgraded, (first[0], "present", "upgraded"))
        self.assertEqual(regressed, (first[0], "present", "unchanged"))

        Attendance.update_status(first[0], "absent", manually_set=True)
        manual_record = Attendance.record_scan_result(
            self.session_id,
            self.student_id,
            "present",
        )
        self.assertEqual(manual_record, (first[0], "absent", "unchanged"))

        with self.assertRaises(Exception) as duplicate_error:
            db.execute_query(
                """
                INSERT INTO attendance (session_id, student_id, status)
                VALUES (%s, %s, %s)
                """,
                (self.session_id, self.student_id, "present"),
            )
        self.assertEqual(duplicate_error.exception.errno, 1062)
