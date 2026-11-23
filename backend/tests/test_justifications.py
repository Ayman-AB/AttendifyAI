from unittest.mock import patch

from tests.support import (
    BackendTestCase,
    CURRENT_USER,
    Response,
    justifications,
    make_upload,
    route_has_role_guard,
    run_async,
)
from models.justification import Justification


class JustificationRouteTests(BackendTestCase):
    def test_student_absence_list_requires_linked_student_and_returns_records(self):
        self.assert_http_error(
            403,
            run_async,
            justifications.get_my_justifications({"role": "student"}),
        )
        absences = [{"attendance_id": 11, "justification_status": "pending"}]
        with patch.object(Justification, "get_student_absences", return_value=absences) as get_absences:
            result = run_async(
                justifications.get_my_justifications({"role": "student", "student_id": 7})
            )
        get_absences.assert_called_once_with(7)
        self.assertEqual(result["absences"], absences)

    def test_submit_requires_student_link_valid_reason_and_explanation(self):
        self.assert_http_error(
            403,
            run_async,
            justifications.submit_justification(
                11, "illness", "details", None, {"role": "student"}
            ),
        )
        student = {"role": "student", "student_id": 7}
        self.assert_http_error(
            400,
            run_async,
            justifications.submit_justification(11, "invalid", "details", None, student),
        )
        self.assert_http_error(
            400,
            run_async,
            justifications.submit_justification(11, "illness", "  ", None, student),
        )

    def test_submit_requires_own_absent_attendance(self):
        student = {"role": "student", "student_id": 7}
        with patch.object(Justification, "get_for_attendance", return_value=None):
            self.assert_http_error(
                404,
                run_async,
                justifications.submit_justification(11, "illness", "details", None, student),
            )
        with patch.object(
            Justification,
            "get_for_attendance",
            return_value={"attendance_id": 11, "student_id": 7, "status": "present"},
        ):
            self.assert_http_error(
                404,
                run_async,
                justifications.submit_justification(11, "illness", "details", None, student),
            )

    def test_submit_rejects_bad_evidence_type_and_oversized_file(self):
        student = {"role": "student", "student_id": 7}
        attendance_record = {"attendance_id": 11, "student_id": 7, "status": "absent"}
        with patch.object(Justification, "get_for_attendance", return_value=attendance_record):
            self.assert_http_error(
                400,
                run_async,
                justifications.submit_justification(
                    11, "illness", "details", make_upload("notes.txt", b"evidence", "text/plain"), student
                ),
            )
            self.assert_http_error(
                400,
                run_async,
                justifications.submit_justification(
                    11,
                    "illness",
                    "details",
                    make_upload(
                        "large.pdf",
                        b"x" * (justifications.MAX_EVIDENCE_SIZE + 1),
                        "application/pdf",
                    ),
                    student,
                ),
            )

    def test_submit_saves_sanitized_evidence_and_trims_explanation(self):
        student = {"role": "student", "student_id": 7}
        attendance_record = {"attendance_id": 11, "student_id": 7, "status": "absent"}
        upload = make_upload("C:\\fakepath\\medical report.pdf", b"%PDF", "application/pdf")
        with (
            patch.object(Justification, "get_for_attendance", return_value=attendance_record),
            patch.object(Justification, "create", return_value=40) as create,
        ):
            result = run_async(
                justifications.submit_justification(
                    11, "illness", "  Doctor appointment  ", upload, student
                )
            )

        self.assertEqual(result["justification_id"], 40)
        create.assert_called_once_with(
            11,
            7,
            "illness",
            "Doctor appointment",
            b"%PDF",
            "medical_report.pdf",
            "application/pdf",
        )

    def test_duplicate_submission_becomes_conflict(self):
        student = {"role": "student", "student_id": 7}
        attendance_record = {"attendance_id": 11, "student_id": 7, "status": "absent"}
        with (
            patch.object(Justification, "get_for_attendance", return_value=attendance_record),
            patch.object(Justification, "create", side_effect=ValueError("Already submitted")),
        ):
            self.assert_http_error(
                409,
                run_async,
                justifications.submit_justification(11, "illness", "details", None, student),
            )

    def test_admin_can_list_and_review_justifications(self):
        entries = [{"justification_id": 40, "status": "pending"}]
        with patch.object(Justification, "get_admin_list", return_value=entries):
            result = run_async(justifications.get_admin_justifications())
        self.assertEqual(result["justifications"], entries)

        rejected = justifications.ReviewRequest(status="rejected", admin_response="  Not sufficient  ")
        CURRENT_USER["user_id"] = 3
        with patch.object(Justification, "review", return_value="updated") as review:
            response = run_async(justifications.review_justification(40, rejected, CURRENT_USER.copy()))
        review.assert_called_once_with(40, "rejected", "Not sufficient", 3)
        self.assertTrue(response["success"])

    def test_review_requires_rejection_reason_and_maps_not_found_or_conflict(self):
        with patch.object(Justification, "review") as review:
            self.assert_http_error(
                400,
                run_async,
                justifications.review_justification(
                    40,
                    justifications.ReviewRequest(status="rejected"),
                    {"user_id": 3},
                ),
            )
        review.assert_not_called()

        approved = justifications.ReviewRequest(status="approved")
        with patch.object(Justification, "review", return_value="not_found"):
            self.assert_http_error(
                404,
                run_async,
                justifications.review_justification(40, approved, {"user_id": 3}),
            )
        with patch.object(Justification, "review", return_value="already_reviewed"):
            self.assert_http_error(
                409,
                run_async,
                justifications.review_justification(40, approved, {"user_id": 3}),
            )

    def test_evidence_access_is_scoped_and_served_inline(self):
        record = {
            "student_id": 7,
            "evidence": b"%PDF",
            "evidence_filename": "proof.pdf",
            "evidence_content_type": "application/pdf",
        }
        with patch.object(Justification, "get_by_id", return_value=record):
            self.assert_http_error(
                403,
                run_async,
                justifications.get_justification_evidence(
                    40, {"role": "student", "student_id": 8}
                ),
            )
            response = run_async(
                justifications.get_justification_evidence(
                    40, {"role": "student", "student_id": 7}
                )
            )
        self.assertIsInstance(response, Response)
        self.assertEqual(response.body, b"%PDF")
        self.assertEqual(response.headers["content-disposition"], 'inline; filename="proof.pdf"')
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")

    def test_evidence_returns_not_found_when_missing(self):
        with patch.object(Justification, "get_by_id", return_value=None):
            self.assert_http_error(
                404,
                run_async,
                justifications.get_justification_evidence(40, {"role": "admin"}),
            )
        with patch.object(
            Justification,
            "get_by_id",
            return_value={"student_id": 7, "evidence": None},
        ):
            self.assert_http_error(
                404,
                run_async,
                justifications.get_justification_evidence(40, {"role": "admin"}),
            )

    def test_justification_routes_have_expected_role_guards(self):
        self.assertTrue(
            route_has_role_guard(justifications.router, "/api/justifications/mine", "GET", ("student",))
        )
        self.assertTrue(
            route_has_role_guard(justifications.router, "/api/justifications/", "POST", ("student",))
        )
        self.assertTrue(
            route_has_role_guard(justifications.router, "/api/justifications/admin", "GET", ("admin",))
        )
        self.assertTrue(
            route_has_role_guard(
                justifications.router,
                "/api/justifications/{justification_id}/review",
                "PATCH",
                ("admin",),
            )
        )


if __name__ == "__main__":
    import unittest

    unittest.main()
