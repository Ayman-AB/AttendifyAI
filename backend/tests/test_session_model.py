from unittest.mock import patch

from models.database import db
from models.session import Attendance, Session
from tests.support import BackendTestCase


class SessionModelTests(BackendTestCase):
    def test_session_create_reselects_after_duplicate_key_error(self):
        duplicate_error = Exception("duplicate")
        duplicate_error.errno = 1062
        with (
            patch.object(db, "fetch_one", side_effect=[None, {"session_id": 25}]),
            patch.object(db, "execute_query", side_effect=duplicate_error),
        ):
            self.assertEqual(Session.create("2026-03-10", "Math", "CS-1"), 25)

    def test_attendance_create_reselects_after_duplicate_key_error(self):
        duplicate_error = Exception("duplicate")
        duplicate_error.errno = 1062
        with (
            patch.object(db, "fetch_one", side_effect=[None, {"attendance_id": 41}]),
            patch.object(db, "execute_query", side_effect=duplicate_error),
        ):
            self.assertEqual(Attendance.create(25, 8, "absent"), 41)

    def test_attendance_create_does_not_demote_present_or_manual_records(self):
        present = {"attendance_id": 41, "status": "present", "manually_set": False}
        manually_set = {"attendance_id": 42, "status": "absent", "manually_set": True}
        with (
            patch.object(db, "fetch_one", side_effect=[present, manually_set]),
            patch.object(db, "execute_query") as execute_query,
        ):
            self.assertEqual(Attendance.create(25, 8, "absent"), 41)
            self.assertEqual(Attendance.create(25, 9, "present"), 42)

        execute_query.assert_not_called()

    def test_session_and_attendance_queries_include_newest_first_tiebreakers(self):
        with patch.object(db, "fetch_all", return_value=[]) as fetch_all:
            Session.get_by_class("CS-1")
            Session.get_by_date("2026-03-10")
            Attendance.get_by_student(10)
            Attendance.get_by_student_and_professor(10, 4)
            Attendance.get_by_session(25)

        queries = [call.args[0] for call in fetch_all.call_args_list]
        self.assertIn("ORDER BY session_date DESC, session_id DESC", queries[0])
        self.assertIn("ORDER BY session_id DESC", queries[1])
        self.assertIn("ORDER BY s.session_date DESC, s.session_id DESC", queries[2])
        self.assertIn("ORDER BY s.session_date DESC, s.session_id DESC", queries[3])
        self.assertIn("ORDER BY s.student_name ASC, a.attendance_id ASC", queries[4])
