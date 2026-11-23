from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from typing import List, Optional
from pydantic import BaseModel
from models.student import Student
from models.session import Session, Attendance
from models.class_group import ClassGroup
from models.notification import notify_absences, retract_absence
from utils.face_recognition import face_engine
from utils.file_handler import validate_image_file
from core.deps import get_current_user, require_roles
from datetime import datetime
import json
import traceback

router = APIRouter(prefix="/api/attendance", tags=["attendance"])

# Pydantic models
class AttendanceStatusUpdate(BaseModel):
    status: str

@router.post("/verify", status_code=201, dependencies=[Depends(require_roles("admin", "professor"))])
async def verify_attendance(
    session_date: str = Form(...),
    course_name: str = Form(...),
    class_id: Optional[int] = Form(default=None),
    all_students: bool = Form(default=False),
    group_photo: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Vérifier la présence avec une photo de groupe (Webcam ou Upload)"""
    try:
        if all_students:
            if current_user["role"] != "admin":
                raise HTTPException(status_code=403, detail="Accès non autorisé")
            if class_id is not None:
                raise HTTPException(status_code=400, detail="Choisissez une classe ou tous les étudiants")
            class_name = "All classes"
            students = Student.get_all()
        else:
            if class_id is None:
                raise HTTPException(status_code=400, detail="Veuillez choisir une classe")
            attendance_class = ClassGroup.get_attendance_class(
                class_id,
                current_user["user_id"],
                current_user["role"],
            )
            if not attendance_class:
                raise HTTPException(status_code=404, detail="Classe non trouvée ou non assignée")
            class_name = attendance_class["class"]["class_code"]
            students = attendance_class["students"]

        if not students:
            message = (
                "Aucun étudiant enregistré dans le système"
                if all_students
                else "Aucun étudiant inscrit dans cette classe"
            )
            raise HTTPException(status_code=400, detail=message)

        # Charger l'image en mémoire
        img, message = await validate_image_file(group_photo)
        if img is None:
            raise HTTPException(status_code=400, detail=message)
        
        # Extraire tous les embeddings de la photo de groupe
        embeddings, message = face_engine.extract_multiple_embeddings_from_image(img)
        
        if len(embeddings) == 0:
            raise HTTPException(status_code=400, detail=message or "Aucun visage détecté sur la photo")
        
        # Créer la session
        try:
            session_id = Session.create(session_date, course_name, class_name)
            if session_id is None:
                raise HTTPException(status_code=500, detail="Erreur lors de la création de la session")
        except Exception as e:
            traceback.print_exc()
            raise HTTPException(status_code=500, detail=f"Erreur session: {str(e)}")
        
        # Comparer les visages détectés avec les étudiants enregistrés
        detected_students = set()
        confidence_map = {}
        
        for embedding in embeddings:
            student, confidence = face_engine.find_student_by_embedding(embedding, students)
            if student:
                s_id = student['student_id']
                detected_students.add(s_id)
                # Conserver le meilleur score si détecté plusieurs fois
                if s_id not in confidence_map or confidence > confidence_map[s_id]:
                    confidence_map[s_id] = float(confidence)
        
        # Enregistrer les présences dans MySQL et préparer les listes avec les identifiants
        present_students = []
        absent_students = []
        
        for student in students:
            is_present = student['student_id'] in detected_students
            status = 'present' if is_present else 'absent'
            attendance_id = Attendance.create(session_id, student['student_id'], status)
            
            record = {
                'attendance_id': attendance_id,
                'student_id': student['student_id'],
                'name': student['student_name'],
                'email': student.get('email', ''),
                'status': status
            }
            
            if is_present:
                record['confidence'] = confidence_map.get(student['student_id'], 1.0)
                present_students.append(record)
            else:
                absent_students.append(record)
        
        notify_absences({"course_name": course_name, "session_date": session_date}, absent_students)

        return {
            'success': True,
            'message': 'Présence vérifiée et enregistrée avec succès',
            'session_id': session_id,
            'saved_to_db': True,
            'total_students': len(students),
            'present': len(present_students),
            'absent': len(absent_students),
            'present_students': present_students,
            'absent_students': absent_students
        }
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erreur: {str(e)}")

@router.put(
    "/{attendance_id}/status",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def update_attendance_status(
    attendance_id: int,
    data: AttendanceStatusUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Mettre à jour manuellement le statut de présence d'un étudiant (présent / absent)"""
    if data.status not in ["present", "absent"]:
        raise HTTPException(status_code=400, detail="Le statut doit être 'present' ou 'absent'")

    attendance = Attendance.get_session_class(attendance_id)
    if not attendance:
        raise HTTPException(status_code=404, detail="Présence non trouvée")
    if current_user["role"] != "admin" and not ClassGroup.professor_teaches_class_code(
        current_user["user_id"],
        attendance["class"],
    ):
        raise HTTPException(status_code=403, detail="Accès non autorisé")
    
    previous = Attendance.get_with_session(attendance_id)
    success = Attendance.update_status(attendance_id, data.status)
    if not success:
        raise HTTPException(status_code=500, detail="Échec de mise à jour du statut")
        
    if previous and previous["status"] != data.status:
        if data.status == "absent":
            notify_absences(previous, [{"attendance_id": attendance_id, "student_id": previous["student_id"]}])
        else:
            retract_absence(attendance_id)

    return {
        "success": True, 
        "message": f"Statut mis à jour : {data.status}",
        "attendance_id": attendance_id,
        "status": data.status
    }

@router.get(
    "/session/{session_id}",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def get_session_attendance(
    session_id: int,
    current_user: dict = Depends(get_current_user),
):
    """Récupérer les résultats de présence d'une session"""
    try:
        session = Session.get_by_id(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Session non trouvée")
        if current_user["role"] != "admin" and not ClassGroup.professor_teaches_class_code(
            current_user["user_id"],
            session["class"],
        ):
            raise HTTPException(status_code=403, detail="Accès non autorisé")
        
        attendance_records = Attendance.get_by_session(session_id)
        
        present = [r for r in attendance_records if r['status'] == 'present']
        absent = [r for r in attendance_records if r['status'] == 'absent']
        
        return {
            'success': True,
            'session': {
                'session_id': session['session_id'],
                'date': str(session['session_date']),
                'course': session['course_name'],
                'class': session['class']
            },
            'total': len(attendance_records),
            'present_count': len(present),
            'absent_count': len(absent),
            'present_students': [{'attendance_id': p.get('attendance_id'), 'student_id': p['student_id'], 'name': p['student_name'], 'email': p['email']} for p in present],
            'absent_students': [{'attendance_id': a.get('attendance_id'), 'student_id': a['student_id'], 'name': a['student_name'], 'email': a['email']} for a in absent]
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/student/{student_id}")
async def get_student_attendance(
    student_id: int,
    current_user: dict = Depends(get_current_user),
):
    """Récupérer l'historique de présence d'un étudiant"""
    if not (current_user["role"] in ("admin", "professor") or (current_user["role"] == "student" and current_user.get("student_id") == student_id)):
        raise HTTPException(status_code=403, detail="Accès non autorisé")
    try:
        role = current_user.get("role")
        if role == "student":
            if current_user.get("student_id") != student_id:
                raise HTTPException(status_code=403, detail="Accès non autorisé")
        elif role == "professor":
            if not ClassGroup.professor_teaches_student(current_user["user_id"], student_id):
                raise HTTPException(status_code=403, detail="Accès non autorisé")
        elif role != "admin":
            raise HTTPException(status_code=403, detail="Accès non autorisé")

        student = Student.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=404, detail="Étudiant non trouvé")
        
        records = (
            Attendance.get_by_student_and_professor(student_id, current_user["user_id"])
            if role == "professor"
            else Attendance.get_by_student(student_id)
        )
        
        return {
            'success': True,
            'student': {
                'student_id': student['student_id'],
                'name': student['student_name'],
                'email': student['email']
            },
            'attendance_history': records,
            'total_sessions': len(records),
            'present_count': len([r for r in records if r['status'] == 'present']),
            'absent_count': len([r for r in records if r['status'] == 'absent'])
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get(
    "/sessions",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def get_all_sessions(current_user: dict = Depends(get_current_user)):
    """Récupérer toutes les sessions"""
    try:
        sessions = (
            Session.get_all()
            if current_user["role"] == "admin"
            else Session.get_by_professor(current_user["user_id"])
        )
        return {
            'success': True,
            'sessions': sessions
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
