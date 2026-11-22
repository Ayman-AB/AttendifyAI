import json
from pathlib import Path
import unittest

import numpy as np

from utils.face_recognition import face_engine
from utils.file_handler import validate_image_file_sync


class FaceModelImageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        image_dir = Path(__file__).parent / "fixtures" / "faces"
        cls.embeddings = {}

        for name in ("messi1.jpg", "messi2.jpeg", "suuuu.jpg"):
            image_data = (image_dir / name).read_bytes()
            image, message = validate_image_file_sync(image_data, name)
            if image is None:
                raise RuntimeError(f"Could not load {name}: {message}")

            embedding, status = face_engine.extract_face_embedding_from_image(image)
            if embedding is None:
                raise RuntimeError(f"Could not extract a face from {name}: {status}")

            vector = np.asarray(embedding, dtype=np.float32).reshape(-1)
            if vector.size == 0 or not np.isfinite(vector).all():
                raise RuntimeError(f"Model returned an invalid embedding for {name}")
            cls.embeddings[name] = vector

    def test_model_matches_same_person_images_and_separates_different_people(self):
        students = [
            {
                "student_id": 1,
                "student_name": "Messi",
                "face_embeddings": json.dumps(
                    {
                        "embeddings": [
                            self.embeddings["messi1.jpg"].tolist(),
                            self.embeddings["messi2.jpeg"].tolist(),
                        ],
                        "image_hashes": [],
                    }
                ),
            },
            {
                "student_id": 2,
                "student_name": "Ronaldo",
                "face_embeddings": json.dumps(
                    {
                        "embeddings": [self.embeddings["suuuu.jpg"].tolist()],
                        "image_hashes": [],
                    }
                ),
            },
        ]

        for image_name in ("messi1.jpg", "messi2.jpeg"):
            student, _confidence = face_engine.find_student_by_embedding(
                self.embeddings[image_name],
                students,
            )
            self.assertIsNotNone(student, f"{image_name} was not recognized")
            self.assertEqual(student["student_id"], 1)

        student, _confidence = face_engine.find_student_by_embedding(
            self.embeddings["suuuu.jpg"],
            students,
        )
        self.assertIsNotNone(student, "suuuu.jpg was not recognized")
        self.assertEqual(student["student_id"], 2)
