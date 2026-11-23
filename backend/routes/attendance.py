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
    """Récupérer l'historique de présence d'un étudiant avec calcul du taux d'assiduité"""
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

@router.get(
    "/sessions",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def get_all_sessions(current_user: dict = Depends(get_current_user)):
    """Récupérer l'historique complet des sessions avec statistiques"""
    try:
        from models.database import db
        where_clause = ""
        params = []
        if current_user["role"] != "admin":
            where_clause = """
                JOIN classes c ON c.class_code = s.class
                JOIN class_professors cp ON cp.class_id = c.class_id
                JOIN professors p ON p.professor_id = cp.professor_id
                WHERE p.user_id = %s
            """
            params.append(current_user["user_id"])

        query = f"""
            SELECT 
                s.session_id,
                s.session_date,
                s.course_name,
                s.class,
                s.created_at,
                COUNT(a.attendance_id) AS total_students,
                COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
                COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count
            FROM sessions s
            {where_clause}
            LEFT JOIN attendance a ON s.session_id = a.session_id
            GROUP BY s.session_id, s.session_date, s.course_name, s.class, s.created_at
            ORDER BY s.session_date DESC, s.session_id DESC
        """
        rows = db.fetch_all(query, tuple(params) if params else None)
        sessions = []
        for r in rows:
            total = int(r.get('total_students', 0))
            present = int(r.get('present_count', 0))
            absent = int(r.get('absent_count', 0))
            rate = round((present / total * 100), 1) if total > 0 else 100.0
            sessions.append({
                'session_id': r['session_id'],
                'session_date': str(r['session_date']),
                'course_name': r.get('course_name') or 'Séance',
                'class': r.get('class') or '',
                'created_at': str(r.get('created_at', '')),
                'total_students': total,
                'present_count': present,
                'absent_count': absent,
                'attendance_rate': rate
            })
        return {
            'success': True,
            'sessions': sessions
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/absents", dependencies=[Depends(require_roles("admin", "professor"))])
async def get_absents_summary(class_name: Optional[str] = None):
    """Vue rapide des étudiants absents avec compteur d'absences, filtrable par classe"""
    try:
        from models.database import db
        query = """
            SELECT 
                s.student_id,
                s.student_name,
                s.email,
                s.class,
                COUNT(a.attendance_id) AS total_absences,
                MAX(sess.session_date) AS last_absence_date,
                MAX(sess.course_name) AS last_course
            FROM students s
            JOIN attendance a ON s.student_id = a.student_id
            JOIN sessions sess ON a.session_id = sess.session_id
            WHERE a.status = 'absent'
        """
        params = []
        if class_name:
            query += " AND s.class = %s"
            params.append(class_name)

        query += """
            GROUP BY s.student_id, s.student_name, s.email, s.class
            ORDER BY total_absences DESC, s.student_name ASC
        """
        rows = db.fetch_all(query, tuple(params) if params else None)
        absents = []
        for r in rows:
            absents.append({
                'student_id': r['student_id'],
                'student_name': r['student_name'],
                'email': r['email'],
                'class': r.get('class') or '',
                'total_absences': int(r.get('total_absences', 0)),
                'last_absence_date': str(r['last_absence_date']) if r.get('last_absence_date') else '',
                'last_course': r.get('last_course') or ''
            })
        return {
            'success': True,
            'absents': absents,
            'total_absents': len(absents)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
