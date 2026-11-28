from datetime import date, timedelta
from unittest.mock import patch

from tests.support import (
    AsyncMock,
    BackendTestCase,
    CURRENT_USER,
    attendance,
    make_upload,
    route_has_role_guard,
    run_async,
)
from models.class_group import ClassGroup
from models.session import Attendance, Session
from models.student import Student


class AttendanceRouteTests(BackendTestCase):
    def test_verify_attendance_records_detected_and_absent_students(self):
        first = {"student_id": 1, "student_name": "Present", "email": "present@example.com"}
        second = {"student_id": 2, "student_name": "Absent", "email": "absent@example.com"}
        with (
            patch.object(Student, "get_all", return_value=[first, second]),
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                attendance.face_engine,
                "extract_multiple_embeddings_from_image",
                return_value=([object(), object()], ""),
            ),
            patch.object(
                attendance.face_engine,
                "find_student_by_embedding",
                side_effect=[(first, 0.7), (first, 0.92)],
            ),
            patch.object(Session, "create", return_value=22),
            patch.object(
                Attendance,
                "record_scan_result",
                side_effect=[
                    (101, "present", "created"),
                    (102, "absent", "created"),
                ],
            ) as record_scan,
            patch.object(attendance, "notify_absences") as notify_absences,
        ):
            result = run_async(
                attendance.verify_attendance(
                    session_date="2026-03-10",
                    course_name="Math",
                    class_id=None,
                    all_students=True,
                    group_photo=make_upload(),
                    current_user={"user_id": 1, "role": "admin"},
                )
            )

        self.assertEqual((result["present"], result["absent"]), (1, 1))
        self.assertEqual(result["present_students"][0]["confidence"], 0.92)
        self.assertEqual(result["absent_students"][0]["student_id"], 2)
        self.assertEqual(record_scan.call_count, 2)
        notify_absences.assert_called_once_with(
            {"course_name": "Math", "session_date": "2026-03-10"},
            result["absent_students"],
        )

    def test_rescan_upgrades_absence_without_retrograding_manual_present(self):
        first = {"student_id": 1, "student_name": "Upgraded", "email": "one@example.com"}
        second = {"student_id": 2, "student_name": "Absent", "email": "two@example.com"}
        with (
            patch.object(Student, "get_all", return_value=[first, second]),
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                attendance.face_engine,
                "extract_multiple_embeddings_from_image",
                return_value=([object()], ""),
            ),
            patch.object(
                attendance.face_engine,
                "find_student_by_embedding",
                return_value=(first, 0.9),
            ),
            patch.object(Session, "create", return_value=22),
            patch.object(
                Attendance,
                "record_scan_result",
                side_effect=[
                    (101, "present", "upgraded"),
                    (102, "absent", "created"),
                ],
            ),
            patch.object(attendance, "notify_absences") as notify_absences,
            patch.object(attendance, "retract_absence") as retract_absence,
        ):
            result = run_async(
                attendance.verify_attendance(
                    session_date="2026-03-10",
                    course_name="Math",
                    class_id=None,
                    all_students=True,
                    group_photo=make_upload(),
                    current_user={"user_id": 1, "role": "admin"},
                )
            )

        self.assertEqual(result["upgraded_students"], [result["present_students"][0]])
        self.assertEqual(result["upgraded_students"][0]["attendance_id"], 101)
        retract_absence.assert_called_once_with(101)
        notify_absences.assert_called_once_with(
            {"course_name": "Math", "session_date": "2026-03-10"},
            [result["absent_students"][0]],
        )

    def test_verify_attendance_rejects_future_or_invalid_dates_and_course_names(self):
        future_date = (date.today() + timedelta(days=1)).isoformat()
        invalid_inputs = [
            ("2026-2-01", "Math", "La date doit respecter le format YYYY-MM-DD"),
            (future_date, "Math", "La date de la session ne peut pas être dans le futur"),
            ("2026-03-10", "  ", "Le nom du cours doit contenir entre 1 et 100 caractères"),
            ("2026-03-10", "x" * 101, "Le nom du cours doit contenir entre 1 et 100 caractères"),
        ]
        for session_date, course_name, expected_detail in invalid_inputs:
            with self.subTest(session_date=session_date, course_name=course_name):
                try:
                    run_async(
                        attendance.verify_attendance(
                            session_date=session_date,
                            course_name=course_name,
                            class_id=None,
                            all_students=True,
                            group_photo=make_upload(),
                            current_user={"user_id": 1, "role": "admin"},
                        )
                    )
                except Exception as error:
                    self.assertEqual(error.status_code, 400)
                    self.assertEqual(error.detail, expected_detail)
                else:
                    self.fail("Invalid attendance input should be rejected")

    def test_verify_attendance_requires_class_or_admin_all_students(self):
        self.assert_http_error(
            400,
            run_async,
            attendance.verify_attendance(
                "2026-03-10", "Math", None, False, make_upload(),
                {"user_id": 4, "role": "professor"},
            ),
        )
        self.assert_http_error(
            403,
            run_async,
            attendance.verify_attendance(
                "2026-03-10", "Math", None, True, make_upload(),
                {"user_id": 4, "role": "professor"},
            ),
        )

    def test_verify_attendance_uses_assigned_class_roster(self):
        class_data = {
            "class": {"class_code": "CS-1"},
            "students": [{"student_id": 7, "student_name": "Student", "email": "s@example.com"}],
        }
        with (
            patch.object(ClassGroup, "get_attendance_class", return_value=class_data) as get_class,
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(None, "invalid image"))),
        ):
            self.assert_http_error(
                400,
                run_async,
                attendance.verify_attendance(
                    "2026-03-10", "Math", 3, False, make_upload(),
                    {"user_id": 4, "role": "professor"},
                ),
            )
        get_class.assert_called_once_with(3, 4, "professor")

    def test_verify_attendance_rejects_unassigned_class(self):
        with patch.object(ClassGroup, "get_attendance_class", return_value=None):
            self.assert_http_error(
                404,
                run_async,
                attendance.verify_attendance(
                    "2026-03-10", "Math", 3, False, make_upload(),
                    {"user_id": 4, "role": "professor"},
                ),
            )

    def test_update_status_validates_status_and_class_authorization(self):
        body = attendance.AttendanceStatusUpdate(status="late")
        self.assert_http_error(
            400,
            run_async,
            attendance.update_attendance_status(5, body, {"user_id": 1, "role": "admin"}),
        )

        body = attendance.AttendanceStatusUpdate(status="present")
        with patch.object(Attendance, "get_session_class", return_value=None):
            self.assert_http_error(
                404,
                run_async,
                attendance.update_attendance_status(5, body, {"user_id": 1, "role": "admin"}),
            )

        with (
            patch.object(Attendance, "get_session_class", return_value={"class": "CS-1"}),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=False),
        ):
            self.assert_http_error(
                403,
                run_async,
                attendance.update_attendance_status(5, body, {"user_id": 8, "role": "professor"}),
            )

    def test_update_status_reports_persistence_failure_and_success(self):
        body = attendance.AttendanceStatusUpdate(status="absent")
        current_user = {"user_id": 1, "role": "admin"}
        with (
            patch.object(Attendance, "get_session_class", return_value={"class": "CS-1"}),
            patch.object(
                Attendance,
                "get_with_session",
                return_value={
                    "status": "present",
                    "student_id": 8,
                    "course_name": "Math",
                    "session_date": "2026-03-10",
                },
            ),
            patch.object(Attendance, "update_status", return_value=False),
        ):
            self.assert_http_error(
                500,
                run_async,
                attendance.update_attendance_status(5, body, current_user),
            )

        with (
            patch.object(Attendance, "get_session_class", return_value={"class": "CS-1"}),
            patch.object(
                Attendance,
                "get_with_session",
                return_value={
                    "status": "present",
                    "student_id": 8,
                    "course_name": "Math",
                    "session_date": "2026-03-10",
                },
            ),
            patch.object(Attendance, "update_status", return_value=True) as update_status,
            patch.object(attendance, "notify_absences"),
        ):
            result = run_async(attendance.update_attendance_status(5, body, current_user))
        self.assertEqual(result["status"], "absent")
        update_status.assert_called_once_with(5, "absent", manually_set=True)

    def test_session_attendance_checks_professor_class_and_counts_records(self):
        session = {
            "session_id": 9,
            "session_date": "2026-03-10",
            "course_name": "Math",
            "class": "CS-1",
        }
        with (
            patch.object(Session, "get_by_id", return_value=session),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=False),
        ):
            self.assert_http_error(
                403,
                run_async,
                attendance.get_session_attendance(
                    9, {"user_id": 8, "role": "professor"}
                ),
            )

        records = [
            {"attendance_id": 11, "student_id": 1, "student_name": "A", "email": "a@example.com", "status": "present"},
            {"attendance_id": 12, "student_id": 2, "student_name": "B", "email": "b@example.com", "status": "absent"},
            {
                "attendance_id": 13,
                "student_id": 3,
                "student_name": "C",
                "email": "c@example.com",
                "status": "absent",
                "justification_status": "approved",
            },
        ]
        with (
            patch.object(Session, "get_by_id", return_value=session),
            patch.object(Attendance, "get_by_session", return_value=records),
        ):
            result = run_async(
                attendance.get_session_attendance(9, {"user_id": 1, "role": "admin"})
            )
        self.assertEqual((result["present_count"], result["absent_count"]), (1, 1))
        self.assertEqual((result["excused_count"], result["total"]), (1, 3))

    def test_student_attendance_enforces_self_and_professor_scope(self):
        CURRENT_USER.update({"user_id": 1, "role": "student", "student_id": 10})
        self.assert_http_error(
            403,
            run_async,
            attendance.get_student_attendance(11, CURRENT_USER.copy()),
        )

        CURRENT_USER.update({"user_id": 8, "role": "professor"})
        with patch.object(ClassGroup, "professor_teaches_student", return_value=False):
            self.assert_http_error(
                403,
                run_async,
                attendance.get_student_attendance(10, CURRENT_USER.copy()),
            )

        student = {"student_id": 10, "student_name": "Student", "email": "s@example.com"}
        records = [
            {"status": "present", "justification_status": None},
            {"status": "absent", "justification_status": "approved"},
            {"status": "absent", "justification_status": "pending"},
        ]
        with (
            patch.object(ClassGroup, "professor_teaches_student", return_value=True),
            patch.object(Student, "get_by_id", return_value=student),
            patch.object(Attendance, "get_by_student_and_professor", return_value=records) as get_records,
        ):
            result = run_async(
                attendance.get_student_attendance(10, {"user_id": 8, "role": "professor"})
            )
        get_records.assert_called_once_with(10, 8)
        self.assertEqual(result["absent_count"], 1)
        self.assertEqual(result["excused_count"], 1)
        self.assertEqual(result["attendance_rate"], 50.0)

    def test_sessions_are_scoped_by_current_role(self):
        CURRENT_USER.update({"user_id": 8, "role": "professor"})
        with patch.object(Session, "get_by_professor", return_value=[{"session_id": 4}]) as get_sessions:
            result = run_async(attendance.get_all_sessions(CURRENT_USER.copy()))
        get_sessions.assert_called_once_with(8)
        self.assertEqual(result["sessions"], [{"session_id": 4}])

    def test_attendance_write_routes_require_admin_or_professor(self):
        self.assertTrue(
            route_has_role_guard(attendance.router, "/api/attendance/verify", "POST", ("admin", "professor"))
        )
        self.assertTrue(
            route_has_role_guard(
                attendance.router,
                "/api/attendance/{attendance_id}/status",
                "PUT",
                ("admin", "professor"),
            )
        )


if __name__ == "__main__":
    import unittest

    unittest.main()
