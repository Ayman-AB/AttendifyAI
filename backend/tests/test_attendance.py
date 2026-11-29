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
                "record_scan_results_bulk",
                return_value=[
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
        record_scan.assert_called_once_with(22, [(1, "present"), (2, "absent")])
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
                "record_scan_results_bulk",
                return_value=[
                    (101, "present", "upgraded"),
                    (102, "absent", "created"),
                ],
            ),
            patch.object(attendance, "notify_absences") as notify_absences,
            patch.object(attendance, "retract_absences") as retract_absences,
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
        retract_absences.assert_called_once_with([101])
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
            attendance.update_attendance_status,
            5,
            body,
            {"user_id": 1, "role": "admin"},
        )

        body = attendance.AttendanceStatusUpdate(status="present")
        with patch.object(Attendance, "get_session_class", return_value=None):
            self.assert_http_error(
                404,
                attendance.update_attendance_status,
                5,
                body,
                {"user_id": 1, "role": "admin"},
            )

        with (
            patch.object(Attendance, "get_session_class", return_value={"class": "CS-1"}),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=False),
        ):
            self.assert_http_error(
                403,
                attendance.update_attendance_status,
                5,
                body,
                {"user_id": 8, "role": "professor"},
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
                attendance.update_attendance_status,
                5,
                body,
                current_user,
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
            result = attendance.update_attendance_status(5, body, current_user)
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
                attendance.get_session_attendance,
                9,
                {"user_id": 8, "role": "professor"},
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
            result = attendance.get_session_attendance(9, {"user_id": 1, "role": "admin"})
        self.assertEqual((result["present_count"], result["absent_count"]), (1, 1))
        self.assertEqual((result["excused_count"], result["total"]), (1, 3))

    def test_student_attendance_enforces_self_and_professor_scope(self):
        CURRENT_USER.update({"user_id": 1, "role": "student", "student_id": 10})
        self.assert_http_error(
            403,
            attendance.get_student_attendance,
            11,
            CURRENT_USER.copy(),
        )

        CURRENT_USER.update({"user_id": 8, "role": "professor"})
        with patch.object(ClassGroup, "professor_teaches_student", return_value=False):
            self.assert_http_error(
                403,
                attendance.get_student_attendance,
                10,
                CURRENT_USER.copy(),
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
            result = attendance.get_student_attendance(10, {"user_id": 8, "role": "professor"})
        get_records.assert_called_once_with(10, 8)
        self.assertEqual(result["absent_count"], 1)
        self.assertEqual(result["excused_count"], 1)
        self.assertEqual(result["attendance_rate"], 50.0)

    def test_sessions_are_scoped_by_current_role(self):
        CURRENT_USER.update({"user_id": 8, "role": "professor"})
        with patch.object(Session, "get_by_professor", return_value=[{"session_id": 4}]) as get_sessions:
            result = attendance.get_all_sessions(CURRENT_USER.copy())
        get_sessions.assert_called_once_with(8)
        self.assertEqual(result["sessions"], [{"session_id": 4}])

    def test_attendance_write_routes_require_admin_or_professor(self):
        self.assertTrue(
            route_has_role_guard(attendance.router, "/api/attendance/verify", "POST", ("admin", "professor"))
        )
        self.assertTrue(
            route_has_role_guard(attendance.router, "/api/attendance/checkin/start", "POST", ("admin", "professor"))
        )
        self.assertTrue(
            route_has_role_guard(attendance.router, "/api/attendance/checkin/scan", "POST", ("admin", "professor"))
        )
        self.assertTrue(
            route_has_role_guard(attendance.router, "/api/attendance/checkin/finish", "POST", ("admin", "professor"))
        )
        self.assertTrue(
            route_has_role_guard(
                attendance.router,
                "/api/attendance/{attendance_id}/status",
                "PUT",
                ("admin", "professor"),
            )
        )

    def test_checkin_loop_start_scan_and_finish_preserve_present_and_mark_absents_at_end(self):
        class_data = {
            "class": {"class_code": "CS-1"},
            "students": [
                {"student_id": 1, "student_name": "Alice", "email": "alice@example.com"},
                {"student_id": 2, "student_name": "Bob", "email": "bob@example.com"},
            ],
        }
        session_row = {
            "session_id": 77,
            "session_date": "2026-03-10",
            "course_name": "Vision AI",
            "class": "CS-1",
        }
        prof_user = {"user_id": 4, "role": "professor"}

        with (
            patch.object(ClassGroup, "get_attendance_class", return_value=class_data),
            patch.object(Session, "create", return_value=77),
            patch.object(Attendance, "get_by_session", return_value=[]),
            patch.object(Attendance, "record_scan_result") as record_scan,
        ):
            started = attendance.start_checkin_session(
                attendance.CheckInStartRequest(
                    session_date="2026-03-10",
                    course_name="Vision AI",
                    class_id=3,
                ),
                prof_user,
            )
        self.assertEqual(started["session_id"], 77)
        self.assertEqual(started["present_count"], 0)
        self.assertEqual(started["pending_count"], 2)
        record_scan.assert_not_called()

        # Frame with no face in front of camera returns 200 waiting without touching DB
        with (
            patch.object(Session, "get_by_id", return_value=session_row),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=True),
            patch.object(Student, "get_by_class_summary", return_value=class_data["students"]),
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                attendance.face_engine,
                "extract_face_embedding_from_image",
                return_value=(None, "Aucun visage détecté"),
            ),
            patch.object(Attendance, "get_by_session", return_value=[]) as get_by_session,
            patch.object(Attendance, "record_scan_result") as record_scan,
        ):
            waiting = run_async(
                attendance.scan_checkin_frame(77, make_upload("empty.jpg", b"frame"), prof_user)
            )
        self.assertFalse(waiting["face_detected"])
        self.assertFalse(waiting["recognized"])
        get_by_session.assert_called_once_with(77)
        record_scan.assert_not_called()

        # Frame recognizing Alice marks ONLY Alice present
        alice_row = {"attendance_id": 501, "student_id": 1, "status": "present"}
        with (
            patch.object(Session, "get_by_id", return_value=session_row),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=True),
            patch.object(Student, "get_by_class_summary", return_value=class_data["students"]),
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                attendance.face_engine,
                "extract_face_embedding_from_image",
                return_value=([0.9, 0.1], "Succès"),
            ),
            patch.object(attendance, "_batch_match", return_value=({1}, {1: 0.92})),
            patch.object(Attendance, "record_scan_result", return_value=(501, "present", "created")) as record_scan,
            patch.object(Attendance, "get_by_session", return_value=[alice_row]) as get_by_session,
        ):
            scan_res = run_async(
                attendance.scan_checkin_frame(77, make_upload("alice.jpg", b"face"), prof_user)
            )
        self.assertTrue(scan_res["recognized"])
        self.assertFalse(scan_res["already_checked_in"])
        self.assertEqual(scan_res["student"]["student_id"], 1)
        self.assertEqual(scan_res["present_count"], 1)
        self.assertEqual(scan_res["pending_count"], 1)
        get_by_session.assert_called_once_with(77)
        record_scan.assert_called_once_with(77, 1, "present")

        # Finish marks remaining unscanned Bob as absent and notifies Bob once
        with (
            patch.object(Session, "get_by_id", return_value=session_row),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=True),
            patch.object(Student, "get_by_class", return_value=class_data["students"]),
            patch.object(
                Attendance,
                "record_scan_results_bulk",
                return_value=[(501, "present", "unchanged"), (502, "absent", "created")],
            ) as record_bulk,
            patch.object(attendance, "notify_absences") as notify_absences,
        ):
            finished = attendance.finish_checkin_session(
                attendance.CheckInFinishRequest(session_id=77),
                prof_user,
            )
        record_bulk.assert_called_once_with(77, [(1, "absent"), (2, "absent")])
        self.assertEqual(finished["present"], 1)
        self.assertEqual(finished["absent"], 1)
        notify_absences.assert_called_once()
        self.assertEqual(len(notify_absences.call_args.args[1]), 1)
        self.assertEqual(notify_absences.call_args.args[1][0]["student_id"], 2)

    def test_checkin_scan_uses_cache_key_and_single_roster_query(self):
        session_row = {
            "session_id": 88,
            "session_date": "2026-03-10",
            "course_name": "Vision AI",
            "class": "CS-1",
        }
        prof_user = {"user_id": 4, "role": "professor"}
        summary_students = [{"student_id": 1, "student_name": "Alice", "email": "alice@example.com"}]
        with (
            patch.object(Session, "get_by_id", return_value=session_row),
            patch.object(ClassGroup, "professor_teaches_class_code", return_value=True),
            patch.object(Student, "get_by_class_summary", return_value=summary_students),
            patch.object(Student, "get_by_class") as full_get_by_class,
            patch.object(attendance, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                attendance.face_engine,
                "extract_face_embedding_from_image",
                return_value=([0.1, 0.2], "Succès"),
            ),
            patch.object(attendance.face_engine, "batch_match", return_value=(set(), {})) as batch_match,
            patch.object(Attendance, "get_by_session", return_value=[]) as get_by_session,
        ):
            res = run_async(
                attendance.scan_checkin_frame(88, make_upload("unknown.jpg", b"face"), prof_user)
            )
        self.assertTrue(res["face_detected"])
        self.assertFalse(res["recognized"])
        self.assertEqual(batch_match.call_args.kwargs["cache_key"], "CS-1")
        self.assertIsNotNone(batch_match.call_args.kwargs["students_loader"])
        full_get_by_class.assert_not_called()
        get_by_session.assert_called_once_with(88)

    def test_student_and_class_mutations_invalidate_face_cache(self):
        from models import student as student_module
        from unittest.mock import MagicMock

        with patch.object(student_module, "_invalidate_face_cache") as invalidate:
            with patch.object(student_module.db, "execute_query"):
                Student.clear_face_profiles(5)
            invalidate.assert_called_once_with()

            invalidate.reset_mock()
            with (
                patch.object(student_module.db, "fetch_one", return_value={"user_id": 9, "email": "a@example.com"}),
                patch.object(student_module.db, "execute_query"),
            ):
                Student.update(5, face_embeddings={"embeddings": [], "image_hashes": []})
                Student.delete(5)
            self.assertEqual(invalidate.call_count, 2)

            invalidate.reset_mock()
            conn = MagicMock()
            cursor = MagicMock()
            cursor.fetchone.return_value = {"class_code": "CS-1"}
            conn.cursor.return_value = cursor
            with patch.object(student_module.db, "get_connection", return_value=conn):
                Student.set_class(5, 3)
            invalidate.assert_called_once_with()

    def test_record_scan_results_bulk_batches_inserts_upgrades_and_retries_1062(self):
        from unittest.mock import MagicMock
        from models import session as session_module
        from models import notification as notification_module

        class DupError(Exception):
            errno = 1062

        conn = MagicMock()
        cursor = MagicMock()
        conn.cursor.return_value = cursor
        cursor.fetchall.side_effect = [
            [
                {"attendance_id": 10, "student_id": 1, "status": "absent", "manually_set": False},
                {"attendance_id": 11, "student_id": 2, "status": "absent", "manually_set": True},
            ],
            [{"attendance_id": 12, "student_id": 3, "status": "present"}],
        ]

        with patch.object(session_module.db, "get_connection", return_value=conn):
            results = Attendance.record_scan_results_bulk(
                77,
                [(1, "present"), (2, "present"), (3, "present"), (3, "present")],
            )

        self.assertEqual(
            results,
            [
                (10, "present", "upgraded"),
                (11, "absent", "unchanged"),
                (12, "present", "created"),
                (12, "present", "unchanged"),
            ],
        )
        first_sql, first_params = cursor.execute.call_args_list[0].args
        self.assertIn("student_id IN (%s, %s, %s)", first_sql)
        self.assertIn("FOR UPDATE", first_sql)
        self.assertEqual(first_params, (77, 1, 2, 3))
        self.assertEqual(cursor.executemany.call_count, 2)
        conn.commit.assert_called_once()

        # Verify concurrent 1062 duplicate error triggers rollback + single retry
        conn2 = MagicMock()
        cursor2 = MagicMock()
        conn2.cursor.return_value = cursor2
        cursor2.fetchall.side_effect = [
            [],
            [{"attendance_id": 20, "student_id": 4, "status": "present", "manually_set": False}],
        ]
        cursor2.executemany.side_effect = [DupError("Duplicate")]

        with patch.object(session_module.db, "get_connection", return_value=conn2):
            retried = Attendance.record_scan_results_bulk(77, [(4, "present")])
        self.assertEqual(retried, [(20, "present", "unchanged")])
        conn2.rollback.assert_called_once()

        # Verify single DELETE ... IN (...) in retract_absences
        with patch.object(notification_module.db, "execute_query") as exec_query:
            notification_module.retract_absences([])
            exec_query.assert_not_called()
            notification_module.retract_absences([101, 102])
            exec_query.assert_called_once()
            self.assertIn("IN (%s, %s)", exec_query.call_args.args[0])
            self.assertEqual(exec_query.call_args.args[1], (101, 102))


if __name__ == "__main__":
    import unittest

    unittest.main()
