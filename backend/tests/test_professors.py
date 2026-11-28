from unittest.mock import patch

from tests.support import BackendTestCase, professors, route_has_role_guard, run_async
from models import user as user_model
from models.database import db
from models.professor import Professor
from models.class_group import ClassGroup


class ProfessorRoutesTests(BackendTestCase):
    def test_create_professor_creates_user_and_profile(self):
        data = professors.ProfessorCreate(
            name="Dr. Example",
            email="professor@example.com",
            password="secure-password",
            department="Science",
            subject="Math",
        )
        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(user_model, "create", return_value=8) as create_user,
            patch.object(Professor, "create", return_value=12) as create_professor,
        ):
            result = run_async(professors.create_professor(data))

        self.assertEqual(result["professor_id"], 12)
        create_user.assert_called_once_with(
            email="professor@example.com",
            full_name="Dr. Example",
            password="secure-password",
            role="professor",
        )
        create_professor.assert_called_once()

    def test_create_professor_assigns_selected_classes(self):
        data = professors.ProfessorCreate(
            name="Dr. Example",
            email="professor@example.com",
            password="secure-password",
            class_ids=[2, 5],
        )
        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(user_model, "create", return_value=8),
            patch.object(Professor, "create", return_value=12),
            patch.object(ClassGroup, "set_professor_classes") as set_classes,
        ):
            run_async(professors.create_professor(data))

        set_classes.assert_called_once_with(12, [2, 5])

    def test_create_professor_rejects_duplicate_email(self):
        data = professors.ProfessorCreate(
            name="Dr. Example",
            email="professor@example.com",
            password="secure-password",
        )
        with patch.object(user_model, "get_by_email", return_value={"user_id": 1}):
            self.assert_http_error(400, run_async, professors.create_professor(data))

    def test_create_professor_rolls_back_user_if_profile_creation_fails(self):
        data = professors.ProfessorCreate(
            name="Dr. Example",
            email="professor@example.com",
            password="secure-password",
        )
        with (
            patch.object(user_model, "get_by_email", return_value=None),
            patch.object(user_model, "create", return_value=8),
            patch.object(Professor, "create", side_effect=RuntimeError("insert failed")),
            patch.object(db, "execute_query") as delete_user,
        ):
            self.assert_http_error(500, run_async, professors.create_professor(data))
        delete_user.assert_called_once_with("DELETE FROM users WHERE user_id = %s", (8,))

    def test_get_all_professors_returns_empty_list_when_model_returns_none(self):
        with patch.object(Professor, "get_all", return_value=None):
            result = run_async(professors.get_all_professors())
        self.assertEqual(result["professors"], [])

    def test_get_professor_returns_not_found(self):
        with patch.object(Professor, "get_by_id", return_value=None):
            self.assert_http_error(404, run_async, professors.get_professor(44))

    def test_update_professor_checks_duplicate_email(self):
        existing = {"professor_id": 4, "email": "old@example.com"}
        data = professors.ProfessorUpdate(email="taken@example.com")
        with (
            patch.object(Professor, "get_by_id", return_value=existing),
            patch.object(user_model, "get_by_email", return_value={"user_id": 9}),
        ):
            self.assert_http_error(400, run_async, professors.update_professor(4, data))

    def test_update_and_delete_professor(self):
        existing = {"professor_id": 4, "email": "prof@example.com"}
        with (
            patch.object(Professor, "get_by_id", return_value=existing),
            patch.object(Professor, "update") as update,
        ):
            updated = run_async(
                professors.update_professor(4, professors.ProfessorUpdate(name="New name"))
            )
        self.assertTrue(updated["success"])
        update.assert_called_once()

        with (
            patch.object(Professor, "get_by_id", return_value=existing),
            patch.object(Professor, "delete") as delete,
        ):
            deleted = run_async(professors.delete_professor(4))
        self.assertTrue(deleted["success"])
        delete.assert_called_once_with(4)

    def test_update_professor_replaces_class_assignments(self):
        data = professors.ProfessorUpdate(class_ids=[3, 6])
        with (
            patch.object(Professor, "get_by_id", return_value={"professor_id": 4}),
            patch.object(Professor, "update"),
            patch.object(ClassGroup, "set_professor_classes") as set_classes,
        ):
            run_async(professors.update_professor(4, data))

        set_classes.assert_called_once_with(4, [3, 6])

    def test_all_professor_routes_require_admin(self):
        for route in professors.router.routes:
            if not getattr(route, "methods", None):
                continue
            for method in route.methods.intersection({"GET", "POST", "PUT", "DELETE"}):
                self.assertTrue(
                    route_has_role_guard(
                        professors.router,
                        route.path,
                        method,
                        ("admin",),
                    ),
                    f"{method} {route.path} must require admin",
                )
