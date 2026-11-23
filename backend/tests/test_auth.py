from unittest.mock import patch

from tests.support import BackendTestCase, CURRENT_USER, Response, auth, run_async
from core.security import create_access_token, decode_access_token, hash_password, verify_password
from models import user as user_model


class AuthenticationTests(BackendTestCase):
    def test_login_rejects_unknown_or_inactive_users(self):
        credentials = auth.LoginRequest(email="student@example.com", password="secret")
        response = Response()

        with patch.object(user_model, "get_by_email", return_value=None):
            self.assert_http_error(401, run_async, auth.login(credentials, response))

        inactive_user = {
            "user_id": 3,
            "email": credentials.email,
            "full_name": "Student",
            "role": "student",
            "is_active": False,
        }
        with patch.object(user_model, "get_by_email", return_value=inactive_user):
            self.assert_http_error(401, run_async, auth.login(credentials, response))

    def test_login_rejects_wrong_password(self):
        credentials = auth.LoginRequest(email="admin@example.com", password="wrong")
        user = {
            "user_id": 1,
            "email": credentials.email,
            "full_name": "Admin",
            "role": "admin",
            "is_active": True,
            "password_hash": "hash",
        }
        with (
            patch.object(user_model, "get_by_email", return_value=user),
            patch.object(auth, "verify_password", return_value=False),
        ):
            self.assert_http_error(401, run_async, auth.login(credentials, Response()))

    def test_successful_login_sets_http_only_cookie(self):
        credentials = auth.LoginRequest(email="admin@example.com", password="secret")
        user = {
            "user_id": 1,
            "email": credentials.email,
            "full_name": "Admin",
            "role": "admin",
            "is_active": True,
            "password_hash": "hash",
        }
        response = Response()
        with (
            patch.object(user_model, "get_by_email", return_value=user),
            patch.object(auth, "verify_password", return_value=True),
            patch.object(auth, "create_access_token", return_value="signed-token"),
        ):
            result = run_async(auth.login(credentials, response))

        self.assertTrue(result["success"])
        self.assertEqual(result["user"]["role"], "admin")
        cookie = response.headers["set-cookie"].lower()
        self.assertIn("access_token=signed-token", cookie)
        self.assertIn("httponly", cookie)

    def test_student_login_includes_student_profile_fields(self):
        credentials = auth.LoginRequest(email="student@example.com", password="secret")
        user = {
            "user_id": 3,
            "email": credentials.email,
            "full_name": "Student",
            "role": "student",
            "is_active": True,
            "password_hash": "hash",
        }
        with (
            patch.object(user_model, "get_by_email", return_value=user),
            patch.object(auth, "verify_password", return_value=True),
            patch.object(auth, "create_access_token", return_value="token"),
            patch("models.database.db.fetch_one", return_value={"student_id": 18, "class": "CS-1"}),
        ):
            result = run_async(auth.login(credentials, Response()))

        self.assertEqual(result["user"]["student_id"], 18)
        self.assertEqual(result["user"]["class"], "CS-1")

    def test_logout_deletes_cookie(self):
        response = Response()
        result = run_async(auth.logout(response))
        self.assertTrue(result["success"])
        self.assertIn("max-age=0", response.headers["set-cookie"].lower())

    def test_change_password_requires_correct_current_password(self):
        CURRENT_USER.update({"user_id": 2, "role": "student"})
        data = auth.ChangePasswordRequest(current_password="old", new_password="new-password")
        with (
            patch.object(user_model, "get_by_id", return_value={"password_hash": "hash"}),
            patch.object(auth, "verify_password", return_value=False),
        ):
            self.assert_http_error(400, run_async, auth.change_password(data, CURRENT_USER.copy()))

    def test_change_password_updates_hash_after_verification(self):
        CURRENT_USER.update({"user_id": 2, "role": "student"})
        data = auth.ChangePasswordRequest(current_password="old", new_password="new-password")
        with (
            patch.object(user_model, "get_by_id", return_value={"password_hash": "hash"}),
            patch.object(auth, "verify_password", return_value=True),
            patch.object(user_model, "update_password") as update_password,
        ):
            result = run_async(auth.change_password(data, CURRENT_USER.copy()))

        self.assertTrue(result["success"])
        update_password.assert_called_once_with(2, "new-password")

    def test_password_hash_and_jwt_round_trip(self):
        encoded = hash_password("safe-password")
        self.assertTrue(verify_password("safe-password", encoded))
        self.assertFalse(verify_password("incorrect", encoded))

        token = create_access_token(12, "student")
        payload = decode_access_token(token)
        self.assertEqual(payload["sub"], "12")
        self.assertEqual(payload["role"], "student")
