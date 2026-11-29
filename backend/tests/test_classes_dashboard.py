from unittest.mock import patch

from tests.support import (
    BackendTestCase,
    CURRENT_USER,
    classes,
    dashboard,
    route_has_role_guard,
)
from models.class_group import ClassGroup, FILIERE_OPTIONS


class ClassRoutesTests(BackendTestCase):
    def test_class_options_are_built_from_configured_filieres(self):
        result = classes.get_class_options()
        self.assertTrue(result["success"])
        self.assertEqual(
            {item["code"] for item in result["filieres"]},
            set(FILIERE_OPTIONS),
        )

    def test_get_classes_returns_model_data(self):
        expected = [{"id": 4, "name": "Year 1"}]
        with patch.object(ClassGroup, "get_all", return_value=expected):
            result = classes.get_classes()
        self.assertEqual(result["classes"], expected)

    def test_attendance_options_are_scoped_to_current_user(self):
        CURRENT_USER.update({"user_id": 20, "role": "professor"})
        expected = [{"id": 5, "code": "CS-1", "student_count": 8}]
        with patch.object(ClassGroup, "get_attendance_options", return_value=expected) as get_options:
            result = classes.get_attendance_class_options(CURRENT_USER.copy())
        get_options.assert_called_once_with(20, "professor")
        self.assertEqual(result["classes"], expected)

    def test_create_class_passes_trimmed_term(self):
        data = classes.ClassCreateRequest(filiere_code="CS", year="1", term=" Fall ")
        expected = {"id": 9, "code": "CS-1"}
        with patch.object(ClassGroup, "create", return_value=expected) as create:
            result = classes.create_class(data)
        create.assert_called_once_with("CS", "1", "Fall")
        self.assertEqual(result["class"], expected)

    def test_create_class_maps_invalid_data_to_conflict(self):
        data = classes.ClassCreateRequest(filiere_code="invalid", year="1")
        with patch.object(ClassGroup, "create", side_effect=ValueError("Invalid class")):
            self.assert_http_error(409, classes.create_class, data)

    def test_assignments_reject_duplicate_ids_before_persistence(self):
        data = classes.ClassAssignmentsRequest(student_ids=[1, 1], professor_ids=[4])
        with patch.object(ClassGroup, "update_assignments") as update:
            self.assert_http_error(
                400,
                classes.update_class_assignments,
                2,
                data,
            )
        update.assert_not_called()

    def test_admin_only_class_mutations_have_role_guards(self):
        self.assertTrue(route_has_role_guard(classes.router, "/api/classes/", "POST", ("admin",)))
        self.assertTrue(
            route_has_role_guard(
                classes.router,
                "/api/classes/{class_id}/assignments",
                "PUT",
                ("admin",),
            )
        )

    def test_get_all_uses_separate_queries_without_cartesian_join(self):
        from models import class_group as class_group_module

        class_rows = [
            {
                "class_id": 1,
                "class_name": "Classe préparatoire 1",
                "class_code": "CP-1",
                "filiere_code": "CP",
                "filiere_name": "Cycle préparatoire",
                "year": "1",
                "academic_term": "",
            },
            {
                "class_id": 2,
                "class_name": "Cyber - Année 1",
                "class_code": "SITCN-1",
                "filiere_code": "SITCN",
                "filiere_name": "Sécurité IT",
                "year": "1",
                "academic_term": "",
            },
        ]
        student_rows = [
            {"class_id": 1, "student_id": 10},
            {"class_id": 1, "student_id": 10},
            {"class_id": 1, "student_id": 11},
        ]
        prof_rows = [
            {"class_id": 1, "professor_id": 5},
            {"class_id": 2, "professor_id": 6},
        ]
        with patch.object(
            class_group_module.db,
            "fetch_all",
            side_effect=[class_rows, student_rows, prof_rows],
        ) as fetch_all:
            result = ClassGroup.get_all()

        self.assertEqual(fetch_all.call_count, 3)
        self.assertNotIn("LEFT JOIN", fetch_all.call_args_list[0].args[0])
        self.assertEqual(result[0]["student_ids"], [10, 11])
        self.assertEqual(result[0]["professor_ids"], [5])
        self.assertEqual(result[1]["student_ids"], [])
        self.assertEqual(result[1]["professor_ids"], [6])

    def test_get_by_id_loads_only_target_class(self):
        from models import class_group as class_group_module

        row = {
            "class_id": 7,
            "class_name": "Year 1",
            "class_code": "IL-1",
            "filiere_code": "IL",
            "filiere_name": "Ingénierie",
            "year": "1",
            "academic_term": "",
        }
        with patch.object(
            class_group_module.db,
            "fetch_all",
            side_effect=[[row], [{"class_id": 7, "student_id": 21}], [{"class_id": 7, "professor_id": 3}]],
        ) as fetch_all:
            item = ClassGroup.get_by_id(7)

        self.assertEqual(item["id"], 7)
        self.assertEqual(item["student_ids"], [21])
        self.assertEqual(item["professor_ids"], [3])
        self.assertTrue(all(call.args[1] == (7,) for call in fetch_all.call_args_list))


class DashboardRouteTests(BackendTestCase):
    def test_stats_cast_attendance_rate_to_float(self):
        values = {
            "total_students": 5,
            "total_professors": 2,
            "total_classes": 3,
            "sessions_this_month": 6,
            "attendance_rate": 73,
        }
        with patch.object(dashboard.db, "fetch_one", return_value=values):
            result = dashboard.get_dashboard_stats()
        self.assertEqual(result["stats"]["total_students"], 5)
        self.assertEqual(result["stats"]["attendance_rate"], 73.0)

    def test_missing_stats_becomes_server_error(self):
        with patch.object(dashboard.db, "fetch_one", return_value=None):
            self.assert_http_error(500, dashboard.get_dashboard_stats)

    def test_student_dashboard_stats_returns_personal_summary_and_course_breakdown(self):
        student = {
            "student_id": 12,
            "student_name": "Yassir",
            "email": "y@example.com",
            "class": "CS-2",
        }
        records = [
            {
                "attendance_id": 1,
                "session_date": "2026-03-11",
                "course_name": "Vision AI",
                "status": "present",
                "justification_status": None,
            },
            {
                "attendance_id": 2,
                "session_date": "2026-03-10",
                "course_name": "Vision AI",
                "status": "absent",
                "justification_status": "approved",
            },
            {
                "attendance_id": 3,
                "session_date": "2026-03-09",
                "course_name": "Python",
                "status": "absent",
                "justification_status": None,
            },
        ]
        with (
            patch.object(dashboard.Student, "get_by_id", return_value=student),
            patch.object(dashboard.Attendance, "get_by_student", return_value=records),
        ):
            result = dashboard.get_student_dashboard_stats({"user_id": 5, "role": "student", "student_id": 12})
        self.assertTrue(result["success"])
        self.assertEqual(result["total_sessions"], 3)
        self.assertEqual(result["present_count"], 1)
        self.assertEqual(result["excused_count"], 1)
        self.assertEqual(result["absent_count"], 1)
        self.assertEqual(result["attendance_rate"], 50.0)
        self.assertEqual(len(result["course_stats"]), 2)
        self.assertTrue(
            route_has_role_guard(dashboard.router, "/api/dashboard/student/stats", "GET", ("student",))
        )

    def test_student_dashboard_stats_zero_sessions_and_unlinked_account(self):
        student = {"student_id": 12, "student_name": "Yassir", "email": "y@example.com", "class": "CS-2"}
        with (
            patch.object(dashboard.Student, "get_by_id", return_value=student),
            patch.object(dashboard.Attendance, "get_by_student", return_value=[]),
        ):
            result = dashboard.get_student_dashboard_stats({"user_id": 5, "role": "student", "student_id": 12})
        self.assertEqual(result["attendance_rate"], 0.0)

        self.assert_http_error(
            404,
            dashboard.get_student_dashboard_stats,
            {"user_id": 5, "role": "student", "student_id": None},
        )
