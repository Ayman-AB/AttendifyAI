from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from typing import List, Optional
from pydantic import BaseModel
from models.student import Student
from models.session import Session, Attendance
from utils.face_recognition import face_engine
from utils.file_handler import validate_image_file
from core.deps import require_roles
from datetime import datetime
import json
import traceback

router = APIRouter(
    prefix="/api/attendance",
    tags=["attendance"]
)

# Pydantic models
class AttendanceStatusUpdate(BaseModel):
    status: str

@router.post("/verify", status_code=201, dependencies=[Depends(require_roles("admin", "professor"))])
async def verify_attendance(
    session_date: str = Form(...),
    course_name: str = Form(...),
    class_name: str = Form(default="", alias="class"),
    group_photo: UploadFile = File(...)
):
    """Vérifier la présence avec une photo de groupe (Webcam ou Upload)"""
    try:
        # Charger l'image en mémoire
        img, message = await validate_image_file(group_photo)
        if img is None:
            raise HTTPException(status_code=400, detail=message)
        
        # Extraire tous les embeddings de la photo de groupe
        embeddings, message = face_engine.extract_multiple_embeddings_from_image(img)
        
        if len(embeddings) == 0:
            raise HTTPException(status_code=400, detail=message or "Aucun visage détecté sur la photo")
        
        # Récupérer tous les étudiants (ou seulement ceux de la classe)
        if class_name:
            students = Student.get_by_class(class_name)
        else:
            students = Student.get_all()
        
        # Vérifier qu'on a des étudiants
        if not students or len(students) == 0:
            raise HTTPException(status_code=400, detail="Aucun étudiant enregistré dans le système")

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

@router.put("/{attendance_id}/status", dependencies=[Depends(require_roles("admin", "professor"))])
async def update_attendance_status(attendance_id: int, data: AttendanceStatusUpdate):
    """Mettre à jour manuellement le statut de présence d'un étudiant (présent / absent)"""
    if data.status not in ["present", "absent"]:
        raise HTTPException(status_code=400, detail="Le statut doit être 'present' ou 'absent'")
    
    success = Attendance.update_status(attendance_id, data.status)
    if not success:
        raise HTTPException(status_code=500, detail="Échec de mise à jour du statut")
        
    return {
        "success": True, 
        "message": f"Statut mis à jour : {data.status}",
        "attendance_id": attendance_id,
        "status": data.status
    }

@router.get("/session/{session_id}", dependencies=[Depends(require_roles("admin", "professor"))])
async def get_session_attendance(session_id: int):
    """Récupérer les résultats de présence d'une session"""
    try:
        session = Session.get_by_id(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Session non trouvée")
        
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
    current_user: dict = Depends(require_roles("admin", "professor", "student"))
):
    """Récupérer l'historique de présence d'un étudiant avec calcul du taux d'assiduité"""
    try:
        # Contrôle d'accès : un étudiant ne peut consulter que ses propres présences
        if current_user.get("role") == "student" and current_user.get("student_id") != student_id:
            raise HTTPException(status_code=403, detail="Accès non autorisé à cet historique")

        student = Student.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=404, detail="Étudiant non trouvé")
        
        records = Attendance.get_by_student(student_id)
        
        total_sessions = len(records)
        present_count = len([r for r in records if r.get('status') == 'present'])
        absent_count = len([r for r in records if r.get('status') == 'absent'])
        
        # Calcul du taux d'assiduité global (en %)
        attendance_rate = round((present_count / total_sessions * 100), 1) if total_sessions > 0 else 100.0

        return {
            'success': True,
            'student': {
                'student_id': student['student_id'],
                'name': student['student_name'],
                'email': student['email'],
                'class': student.get('class', '')
            },
            'attendance_history': records,
            'total_sessions': total_sessions,
            'present_count': present_count,
            'absent_count': absent_count,
            'attendance_rate': attendance_rate
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/sessions", dependencies=[Depends(require_roles("admin", "professor"))])
async def get_all_sessions():
    """Récupérer toutes les sessions"""
    try:
        sessions = Session.get_all()
        return {
            'success': True,
            'sessions': sessions
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
