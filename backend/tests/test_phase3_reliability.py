import json
from unittest.mock import MagicMock, patch

from tests.support import (
    BackendTestCase,
    CURRENT_USER,
    Response,
    auth,
    professors,
    students,
)
from models.class_group import ClassGroup
from models.professor import Professor
from models.student import Student
from models import user as user_model
from utils.rate_limit import (
    DUMMY_BCRYPT_HASH,
    clear_all_rate_limits,
)


class Phase3ReliabilityTests(BackendTestCase):
    def setUp(self):
        super().setUp()
        clear_all_rate_limits()

    # ---------------------------------------------------------
    # 1. Professor scoping on student routes
    # ---------------------------------------------------------
    def test_admin_sees_all_students(self):
        s1 = {"student_id": 1, "student_name": "Alice", "class": "GI-2A", "email": "a@test.com", "created_at": "2026-01-01", "photos_count": 0}
        s2 = {"student_id": 2, "student_name": "Bob", "class": "GI-2B", "email": "b@test.com", "created_at": "2026-01-01", "photos_count": 0}
        with patch.object(Student, "get_all_summary", return_value=[s1, s2]):
            res = students.get_all_students(CURRENT_USER)
            self.assertEqual(len(res["students"]), 2)

        with patch.object(Student, "get_by_id_summary", return_value=s2):
            res_single = students.get_student(2, CURRENT_USER)
            self.assertEqual(res_single["student"]["student_id"], 2)

        with patch.object(Student, "get_by_class_summary", return_value=[s1]):
            res_class = students.get_class_students("GI-2A", CURRENT_USER)
            self.assertEqual(len(res_class["students"]), 1)

    def test_professor_only_sees_students_in_own_classes(self):
        prof_user = {"user_id": 10, "role": "professor"}
        s1 = {"student_id": 1, "student_name": "Alice", "class": "GI-2A", "email": "a@test.com", "created_at": "2026-01-01", "photos_count": 0}
        s2 = {"student_id": 2, "student_name": "Bob", "class": "GI-2B", "email": "b@test.com", "created_at": "2026-01-01", "photos_count": 0}

        with (
            patch.object(Student, "get_all_summary", return_value=[s1, s2]),
            patch.object(ClassGroup, "get_professor_student_ids", return_value={1}),
        ):
            res = students.get_all_students(prof_user)
            self.assertEqual(len(res["students"]), 1)
            self.assertEqual(res["students"][0]["student_id"], 1)

        # Class route: professor does not teach GI-2B -> filtered (empty list)
        with patch.object(ClassGroup, "professor_teaches_class_code", return_value=False):
            res_class = students.get_class_students("GI-2B", prof_user)
            self.assertEqual(res_class["students"], [])

        # Class route: professor teaches GI-2A -> returns class students
        with (
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=True),
            patch.object(Student, "get_by_class_summary", return_value=[s1]),
        ):
            res_class_ok = students.get_class_students("GI-2A", prof_user)
            self.assertEqual(len(res_class_ok["students"]), 1)
            self.assertEqual(res_class_ok["students"][0]["student_id"], 1)

    def test_professor_single_student_outside_scope_returns_403(self):
        prof_user = {"user_id": 10, "role": "professor"}
        s2 = {"student_id": 2, "student_name": "Bob", "class": "GI-2B", "email": "b@test.com", "created_at": "2026-01-01", "photos_count": 0}

        with (
            patch.object(Student, "get_by_id_summary", return_value=s2),
            patch.object(ClassGroup, "professor_teaches_student", return_value=False),
        ):
            self.assert_http_error(403, students.get_student, 2, prof_user)

        with (
            patch.object(Student, "get_by_id_summary", return_value=s2),
            patch.object(ClassGroup, "professor_teaches_student", return_value=True),
        ):
            res = students.get_student(2, prof_user)
            self.assertEqual(res["student"]["student_id"], 2)

    # ---------------------------------------------------------
    # 2. Professor.update syncing users.full_name
    # ---------------------------------------------------------
    def test_professor_update_syncs_users_full_name_and_email_in_same_transaction(self):
        mock_conn = MagicMock()
        mock_cursor = MagicMock()
        mock_cursor.fetchone.return_value = {"user_id": 7}
        mock_conn.cursor.return_value = mock_cursor

        from models.database import db
        with patch.object(db, "get_connection", return_value=mock_conn):
            success = Professor.update(
                professor_id=3,
                name="Prof. Souhaib",
                email="souhaib@attendify.local",
                department="Informatique",
            )

        self.assertTrue(success)
        mock_conn.commit.assert_called_once()
        mock_conn.rollback.assert_not_called()
        mock_conn.close.assert_called_once()

        executed_sql = [call.args[0] for call in mock_cursor.execute.call_args_list]
        self.assertTrue(any("UPDATE users SET" in sql and "full_name = %s" in sql for sql in executed_sql))
        self.assertTrue(any("UPDATE professors SET" in sql and "professor_name = %s" in sql for sql in executed_sql))

    def test_professor_update_rolls_back_on_error(self):
        mock_conn = MagicMock()
        mock_cursor = MagicMock()
        mock_cursor.fetchone.return_value = {"user_id": 7}
        mock_cursor.execute.side_effect = [None, RuntimeError("DB write failed")]
        mock_conn.cursor.return_value = mock_cursor

        from models.database import db
        with patch.object(db, "get_connection", return_value=mock_conn):
            with self.assertRaises(RuntimeError):
                Professor.update(professor_id=3, name="Prof. Failure")

        mock_conn.rollback.assert_called_once()
        mock_conn.commit.assert_not_called()
        mock_conn.close.assert_called_once()

    # ---------------------------------------------------------
    # 3. Rate limiting (6th attempt gives 429, success resets)
    # ---------------------------------------------------------
    def test_rate_limit_sixth_attempt_gives_429(self):
        credentials = auth.LoginRequest(email="attacker@example.com", password="wrongpassword")
        response = Response()

        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(auth, "verify_password", return_value=False),
        ):
            # 5 failed attempts -> 401
            for _ in range(5):
                self.assert_http_error(401, auth.login, credentials, response)

            # 6th attempt -> 429
            exc = self.assert_http_error(429, auth.login, credentials, response)
            self.assertIn("Trop de tentatives", exc.detail)

    def test_rate_limit_resets_on_successful_login(self):
        credentials = auth.LoginRequest(email="legit@example.com", password="goodpassword")
        user = {
            "user_id": 1,
            "email": "legit@example.com",
            "full_name": "Legit User",
            "role": "admin",
            "is_active": True,
            "password_hash": "hash",
        }
        response = Response()

        with (
            patch.object(user_model, "get_by_email", return_value=user),
            patch.object(auth, "verify_password", side_effect=[False, False, False, False, True]),
            patch.object(auth, "create_access_token", return_value="token"),
        ):
            # 4 failures
            for _ in range(4):
                self.assert_http_error(401, auth.login, credentials, response)

            # 5th attempt succeeds
            res = auth.login(credentials, response)
            self.assertTrue(res["success"])

        # After success, counter is reset: can fail again without immediate 429
        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(auth, "verify_password", return_value=False),
        ):
            self.assert_http_error(401, auth.login, credentials, response)

    def test_rate_limit_purges_expired_keys_periodically(self):
        from utils import rate_limit

        now = [1000.0]
        with patch.object(rate_limit.time, "time", side_effect=lambda: now[0]):
            rate_limit.clear_all_rate_limits()
            for idx in range(rate_limit.RATE_LIMIT_CLEANUP_EVERY_OPS - 5):
                rate_limit.record_failed_attempt(f"stale{idx}@example.com", "10.0.0.1")

            self.assertGreater(len(rate_limit._failed_attempts), 10)
            # Advance past the 5-minute window and trigger cleanup
            now[0] += rate_limit.RATE_LIMIT_WINDOW_SECONDS + 10.0
            rate_limit.check_rate_limit("fresh@example.com", "10.0.0.2")

        self.assertEqual(rate_limit._failed_attempts, {})

    # ---------------------------------------------------------
    # 4. Dummy hash path for timing attack mitigation
    # ---------------------------------------------------------
    def test_unknown_user_runs_verify_against_dummy_hash(self):
        credentials = auth.LoginRequest(email="nonexistent@example.com", password="anypassword")
        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(auth, "verify_password") as mock_verify,
        ):
            self.assert_http_error(401, auth.login, credentials, Response())
            mock_verify.assert_called_once_with(credentials.password, DUMMY_BCRYPT_HASH)

    def test_inactive_user_runs_verify_against_dummy_hash(self):
        credentials = auth.LoginRequest(email="inactive@example.com", password="anypassword")
        inactive_user = {
            "user_id": 99,
            "email": "inactive@example.com",
            "full_name": "Disabled",
            "role": "student",
            "is_active": False,
            "password_hash": "somehash",
        }
        with (
            patch.object(user_model, "get_by_email", return_value=inactive_user),
            patch.object(auth, "verify_password") as mock_verify,
        ):
            self.assert_http_error(401, auth.login, credentials, Response())
            mock_verify.assert_called_once_with(credentials.password, DUMMY_BCRYPT_HASH)

    def test_mysql_pool_size_is_clamped_to_driver_limits(self):
        from config import Settings

        self.assertEqual(Settings(_env_file=None, MYSQL_POOL_SIZE=40).mysql_pool_size, 32)
        self.assertEqual(Settings(_env_file=None, MYSQL_POOL_SIZE=0).mysql_pool_size, 1)
        self.assertEqual(Settings(_env_file=None, MYSQL_POOL_SIZE=16).mysql_pool_size, 16)
