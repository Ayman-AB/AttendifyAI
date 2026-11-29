import hashlib
import json
from pydantic import ValidationError
from unittest.mock import patch

from tests.support import (
    BackendTestCase,
    AsyncMock,
    make_upload,
    route_has_role_guard,
    run_async,
    students,
)
from models.student import Student


class Embedding(list):
    def tolist(self):
        return list(self)


class StudentRouteTests(BackendTestCase):
    def test_student_updates_reject_blank_names_and_invalid_emails(self):
        with self.assertRaises(ValidationError):
            students.StudentUpdateRequest.model_validate({"name": "  "})
        with self.assertRaises(ValidationError):
            students.StudentUpdateRequest.model_validate({"email": "not-an-email"})

    def test_student_registration_rejects_blank_name(self):
        with patch.object(Student, "email_exists") as email_exists:
            self.assert_http_error(
                400,
                run_async,
                students.register_student(
                    name="  ",
                    email="student@example.com",
                    password="initial-password",
                    photos=[make_upload("face.png", b"photo")],
                ),
            )
        email_exists.assert_not_called()

    def test_face_data_reader_supports_legacy_list_and_object_formats(self):
        self.assertEqual(students._get_student_face_data({"face_embeddings": "[[1, 2]]"}), ([[1, 2]], []))
        value = {"embeddings": [[1, 2]], "image_hashes": ["hash"]}
        self.assertEqual(
            students._get_student_face_data({"face_embeddings": json.dumps(value)}),
            ([[1, 2]], ["hash"]),
        )

    def test_face_data_reader_rejects_malformed_data(self):
        with self.assertRaises(ValueError):
            students._get_student_face_data({"face_embeddings": "{invalid"})
        with self.assertRaises(ValueError):
            students._get_student_face_data({"face_embeddings": "null"})

    def test_list_students_omits_embeddings_and_reports_photo_count(self):
        student = {
            "student_id": 5,
            "student_name": "A Student",
            "class": "CS-1",
            "email": "student@example.com",
            "created_at": "2026-01-01",
            "photos_count": 2,
        }
        with patch.object(Student, "get_all_summary", return_value=[student]):
            result = students.get_all_students()

        self.assertEqual(result["students"][0]["photos_count"], 2)
        self.assertNotIn("face_embeddings", result["students"][0])

    def test_register_student_saves_face_embedding(self):
        upload = make_upload("face.png", b"unique-face")
        with (
            patch.object(Student, "email_exists", return_value=False),
            patch.object(Student, "get_all_face_hashes", return_value=set()),
            patch.object(students, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                students.face_engine,
                "extract_face_embedding_from_image",
                return_value=(Embedding([0.1]), ""),
            ),
            patch.object(Student, "create", return_value=16) as create,
        ):
            result = run_async(
                students.register_student(
                    name="A Student",
                    email="student@example.com",
                    password="initial-password",
                    class_id=7,
                    photos=[upload],
                )
            )

        self.assertEqual(result["student_id"], 16)
        self.assertEqual(result["photos_analyzed"], 1)
        created_embeddings = json.loads(create.call_args.args[2])
        self.assertEqual(created_embeddings["embeddings"], [[0.1]])
        self.assertEqual(create.call_args.kwargs["class_id"], 7)

    def test_register_student_rejects_exact_duplicate_photo(self):
        image_bytes = b"already-used"
        image_hash = hashlib.sha256(image_bytes).hexdigest()
        with (
            patch.object(Student, "email_exists", return_value=False),
            patch.object(Student, "get_all_face_hashes", return_value={image_hash}),
            patch.object(students, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(students.face_engine, "extract_face_embedding_from_image") as extract,
        ):
            self.assert_http_error(
                409,
                run_async,
                students.register_student(
                    name="A Student",
                    email="student@example.com",
                    password="initial-password",
                    photos=[make_upload("face.png", image_bytes)],
                ),
            )
        extract.assert_not_called()

    def test_register_student_rejects_duplicate_images_in_same_batch(self):
        image_bytes = b"same-photo-twice"
        with (
            patch.object(Student, "email_exists", return_value=False),
            patch.object(Student, "get_all_face_hashes", return_value=set()),
            patch.object(students, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                students.face_engine,
                "extract_face_embedding_from_image",
                return_value=(Embedding([0.1]), ""),
            ),
        ):
            with self.assertRaises(students.HTTPException) as ctx:
                run_async(
                    students.register_student(
                        name="A Student",
                        email="unique@example.com",
                        password="initial-password",
                        photos=[
                            make_upload("front.png", image_bytes),
                            make_upload("front-copy.png", image_bytes),
                        ],
                    )
                )
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertIn("Duplicate image uploaded", ctx.exception.detail)
        self.assertIn("front-copy.png", ctx.exception.detail)

    def test_register_student_rejects_existing_email_before_face_extraction(self):
        image_bytes = b"already-used"
        with (
            patch.object(Student, "email_exists", return_value=True) as email_exists,
            patch.object(Student, "get_all_face_hashes") as get_hashes,
            patch.object(students, "validate_image_file", new=AsyncMock()) as validate_photo,
        ):
            with self.assertRaises(students.HTTPException) as ctx:
                run_async(
                    students.register_student(
                        name="A Student",
                        email="Existing@Example.com",
                        password="initial-password",
                        photos=[make_upload("face.png", image_bytes)],
                    )
                )
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertIn("already exists", ctx.exception.detail)
        email_exists.assert_called_once_with("existing@example.com")
        get_hashes.assert_not_called()
        validate_photo.assert_not_called()

    def test_register_student_reports_no_face_detected_clearly(self):
        with (
            patch.object(Student, "email_exists", return_value=False),
            patch.object(Student, "get_all_face_hashes", return_value=set()),
            patch.object(students, "validate_image_file", new=AsyncMock(return_value=(object(), ""))),
            patch.object(
                students.face_engine,
                "extract_face_embedding_from_image",
                return_value=(None, "Aucun visage détecté"),
            ),
        ):
            with self.assertRaises(students.HTTPException) as ctx:
                run_async(
                    students.register_student(
                        name="A Student",
                        email="student@example.com",
                        password="initial-password",
                        photos=[make_upload("blurry.png", b"no-face-photo")],
                    )
                )
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("blurry.png", ctx.exception.detail)
        self.assertIn("No face detected", ctx.exception.detail)

    def test_get_student_returns_not_found(self):
        with patch.object(Student, "get_by_id_summary", return_value=None):
            self.assert_http_error(404, students.get_student, 100)

    def test_update_student_does_not_change_class_membership(self):
        body = students.StudentUpdateRequest.model_validate(
            {"name": "New name", "email": "new@example.com", "class": "untrusted-text"}
        )
        with (
            patch.object(Student, "get_by_id", return_value={"student_id": 5}),
            patch.object(Student, "update", return_value=True) as update,
        ):
            result = students.update_student(5, body)

        self.assertTrue(result["success"])
        update.assert_called_once_with(5, name="New name", email="new@example.com")

    def test_update_student_sets_optional_class(self):
        body = students.StudentUpdateRequest.model_validate({"class_id": 7})
        with (
            patch.object(Student, "get_by_id", return_value={"student_id": 5}),
            patch.object(Student, "update", return_value=False),
            patch.object(Student, "set_class", return_value=True) as set_class,
        ):
            result = students.update_student(5, body)

        self.assertTrue(result["success"])
        set_class.assert_called_once_with(5, 7)

    def test_clear_face_profiles_reports_number_cleared(self):
        student = {
            "student_id": 5,
            "face_embeddings": json.dumps({"embeddings": [[1], [2]], "image_hashes": []}),
        }
        with (
            patch.object(Student, "get_by_id", return_value=student),
            patch.object(Student, "clear_face_profiles") as clear,
        ):
            result = students.clear_student_face_profiles(5)

        self.assertEqual(result["photos_cleared"], 2)
        clear.assert_called_once_with(5)

    def test_student_mutations_require_admin(self):
        self.assertTrue(route_has_role_guard(students.router, "/api/students/register", "POST", ("admin",)))
        self.assertTrue(route_has_role_guard(students.router, "/api/students/update/{student_id}", "PUT", ("admin",)))
        self.assertTrue(route_has_role_guard(students.router, "/api/students/{student_id}", "DELETE", ("admin",)))

    def test_student_get_all_face_hashes_reads_only_hashes_and_ignores_legacy_or_bad_rows(self):
        from models import student as student_module

        rows = [
            {"image_hashes": None},
            {"image_hashes": ""},
            {"image_hashes": "{invalid"},
            {"image_hashes": "null"},
            {"image_hashes": '["h1"]'},
            {"image_hashes": b'["h2"]'},
            {"image_hashes": bytearray(b'["h3"]')},
        ]
        with patch.object(student_module.db, "fetch_all", return_value=rows) as fetch_all:
            hashes = Student.get_all_face_hashes()

        self.assertEqual(hashes, {"h1", "h2", "h3"})
        sql = fetch_all.call_args.args[0]
        self.assertIn("JSON_EXTRACT(face_embeddings, '$.image_hashes')", sql)
        self.assertIn("JSON_TYPE(face_embeddings) = 'OBJECT'", sql)

    def test_student_email_exists_queries_lowercase_email(self):
        from models import student as student_module

        with patch.object(student_module.db, "fetch_one", return_value={"1": 1}) as fetch_one:
            self.assertTrue(Student.email_exists("  User@Example.COM "))
        self.assertEqual(fetch_one.call_args.args[1], ("user@example.com",))
