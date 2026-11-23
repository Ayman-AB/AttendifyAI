import cv2
import numpy as np
import json
import os
from config import get_settings

settings = get_settings()

# Désactiver CUDA pour forcer CPU (résoudre les problèmes ONNX)
os.environ['CUDA_VISIBLE_DEVICES'] = '-1'

# Import InsightFace avec gestion d'erreur
try:
    import insightface
    INSIGHTFACE_AVAILABLE = True
except ImportError:
    INSIGHTFACE_AVAILABLE = False
    print("⚠️ InsightFace non trouvé, installez-le avec: pip install insightface")

class FaceRecognitionEngine:
    """Moteur de reconnaissance faciale"""
    
    def __init__(self):
        self.model = None
        if INSIGHTFACE_AVAILABLE:
            self.initialize_model()
        else:
            print("❌ InsightFace non disponible")
    
    def initialize_model(self):
        """Initialiser le modèle InsightFace"""
        try:
            if not INSIGHTFACE_AVAILABLE:
                print("❌ InsightFace non disponible")
                return
            
            # Créer le modèle avec CPU uniquement
            # TODO verify why he import all insightface
            self.model = insightface.app.FaceAnalysis(
                name=settings.face_detection_model,
                providers=['CPUExecutionProvider']  # Forcer CPU
            )
            self.model.prepare(ctx_id=-1)  # -1 pour CPU uniquement
            print(f"✅ Modèle {settings.face_detection_model} initialisé (CPU Mode)")
        except Exception as e:
            import traceback
            print(f"❌ Erreur initialisation modèle: {e}")
            print(traceback.format_exc())
            self.model = None
    
    def extract_face_embedding_from_image(self, img):
        """Extraire l'embedding du visage d'une image (numpy array)"""
        try:
            if self.model is None:
                return None, "Modèle IA non initialisé"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return None, "Aucun visage détecté"
            #TODO he is taking just one face , the most appearing one 
            # Prendre le plus grand visage détecté
            face = max(faces, key=lambda f: (f.bbox[2]-f.bbox[0]) * (f.bbox[3]-f.bbox[1]))
            embedding = face.embedding
            
            return embedding, "Succès"
        except Exception as e:
            return None, f"Erreur: {str(e)}"
    
    def extract_face_embedding(self, image_path):
        """Extraire l'embedding du visage d'une image"""
        try:
            if self.model is None:
                return None, "Modèle IA non initialisé"
            
            img = cv2.imread(image_path)
            if img is None:
                return None, "Image non trouvée"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return None, "Aucun visage détecté"
            
            # Prendre le plus grand visage détecté
            face = max(faces, key=lambda f: (f.bbox[2]-f.bbox[0]) * (f.bbox[3]-f.bbox[1]))
            embedding = face.embedding
            
            return embedding, "Succès"
        except Exception as e:
            return None, f"Erreur: {str(e)}"
    
    def extract_multiple_embeddings(self, image_path):
        """Extraire les embeddings de tous les visages d'une image"""
        try:
            if self.model is None:
                return [], "Modèle IA non initialisé"
            
            img = cv2.imread(image_path)
            if img is None:
                return [], "Image non trouvée"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return [], "Aucun visage détecté"
            
            embeddings = [face.embedding for face in faces]
            return embeddings, f"{len(embeddings)} visage(s) détecté(s)"
        except Exception as e:
            return [], f"Erreur: {str(e)}"
    
    def extract_multiple_embeddings_from_image(self, img):
        """Extraire les embeddings de tous les visages d'une image (numpy array)"""
        try:
            if self.model is None:
                return [], "Modèle IA non initialisé"
            
            if img is None:
                return [], "Image non valide"
            
            faces = self.model.get(img)
            
            if len(faces) == 0:
                return [], "Aucun visage détecté"
            
            embeddings = [face.embedding for face in faces]
            return embeddings, f"{len(embeddings)} visage(s) détecté(s)"
        except Exception as e:
            return [], f"Erreur: {str(e)}"
    
    def compare_embeddings(self, embedding1, embedding2):
        """Comparer deux embeddings (similarité cosinus vectorisée)"""
        try:
            emb1 = np.array(embedding1, dtype=np.float32)
            emb2 = np.array(embedding2, dtype=np.float32)
            n1 = np.linalg.norm(emb1)
            n2 = np.linalg.norm(emb2)
            if n1 == 0 or n2 == 0:
                return 0.0
            return float(np.dot(emb1, emb2) / (n1 * n2))
        except Exception:
            return 0.0
    
    def find_student_by_embedding(self, embedding, students_data, threshold=None):
        """Trouver l'étudiant correspondant basé sur l'embedding avec matching matriciel ultra-rapide"""
        similarity_threshold = threshold or settings.face_similarity_threshold

        try:
            query = np.array(embedding, dtype=np.float32)
            q_norm = np.linalg.norm(query)
            if q_norm == 0:
                return None, 0.0
            query = query / q_norm

            matrix_rows = []
            student_mapping = []

            for student in students_data:
                if 'face_embeddings' not in student:
                    continue
                try:
                    stored = student['face_embeddings']
                    if isinstance(stored, str):
                        stored_data = json.loads(stored)
                    else:
                        stored_data = stored
                    
                    if isinstance(stored_data, dict):
                        embs = stored_data.get('embeddings', [])
                    elif isinstance(stored_data, list):
                        embs = stored_data
                    else:
                        embs = []

                    for e in embs:
                        arr = np.array(e, dtype=np.float32)
                        a_norm = np.linalg.norm(arr)
                        if a_norm > 0:
                            matrix_rows.append(arr / a_norm)
                            student_mapping.append(student)
                except Exception:
                    continue

            if not matrix_rows:
                return None, 0.0

            matrix = np.vstack(matrix_rows)
            scores = np.dot(matrix, query)
            best_idx = int(np.argmax(scores))
            best_score = float(scores[best_idx])

            if best_score >= similarity_threshold:
                return student_mapping[best_idx], best_score
            return None, best_score
        except Exception:
            # Fallback en boucle classique si erreur numpy
            best_match = None
            best_score = 0.0
            for student in students_data:
                if 'face_embeddings' not in student:
                    continue
                try:
                    stored = json.loads(student['face_embeddings']) if isinstance(student['face_embeddings'], str) else student['face_embeddings']
                    embs = stored.get('embeddings', []) if isinstance(stored, dict) else (stored if isinstance(stored, list) else [])
                    for stored_emb in embs:
                        sim = self.compare_embeddings(embedding, stored_emb)
                        if sim > best_score:
                            best_score = sim
                            best_match = student
                except Exception:
                    continue
            if best_score >= similarity_threshold:
                return best_match, best_score
            return None, best_score

# Instance globale
face_engine = FaceRecognitionEngine()
