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
import asyncio
import json
import logging
import re

router = APIRouter(prefix="/api/attendance", tags=["attendance"])
logger = logging.getLogger(__name__)

# Pydantic models
class AttendanceStatusUpdate(BaseModel):
    status: str

def _batch_match(embeddings, students):
    try:
        res = face_engine.batch_match(embeddings, students)
        if isinstance(res, tuple) and len(res) == 2:
            detected, conf = res
            if isinstance(detected, (set, list)) and isinstance(conf, dict):
                return set(detected), conf
    except Exception:
        pass
    detected = set()
    conf = {}
    for emb in embeddings:
        try:
            student, score = face_engine.find_student_by_embedding(emb, students)
            if student:
                s_id = student['student_id']
                detected.add(s_id)
                if s_id not in conf or score > conf[s_id]:
                    conf[s_id] = float(score)
        except Exception:
            continue
    return detected, conf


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
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", session_date):
            raise HTTPException(status_code=400, detail="La date doit respecter le format YYYY-MM-DD")
        try:
            parsed_session_date = datetime.strptime(session_date, "%Y-%m-%d").date()
        except ValueError as error:
            raise HTTPException(status_code=400, detail="La date de la session est invalide") from error
        if parsed_session_date > datetime.now().date():
            raise HTTPException(status_code=400, detail="La date de la session ne peut pas être dans le futur")
        course_name = course_name.strip()
        if not 1 <= len(course_name) <= 100:
            raise HTTPException(
                status_code=400,
                detail="Le nom du cours doit contenir entre 1 et 100 caractères",
            )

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
        
        # Extraire tous les embeddings de la photo de groupe (non-bloquant)
        embeddings, message = await asyncio.to_thread(face_engine.extract_multiple_embeddings_from_image, img)
        
        if len(embeddings) == 0:
            raise HTTPException(status_code=400, detail=message or "Aucun visage détecté sur la photo")
        
        # Créer la session
        try:
            session_id = Session.create(session_date, course_name, class_name)
            if session_id is None:
                raise RuntimeError("Session creation returned no identifier")
        except HTTPException:
            raise
        except Exception as error:
            logger.exception("Could not create attendance session")
            raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
        
        # Comparer les visages détectés avec les étudiants enregistrés
        detected_students, confidence_map = await asyncio.to_thread(
            _batch_match, embeddings, students
        )
        
        # Enregistrer les présences dans MySQL et préparer les listes avec les identifiants
        present_students = []
        absent_students = []
        upgraded_students = []
        new_absent_students = []
        
        for student in students:
            is_present = student['student_id'] in detected_students
            status = 'present' if is_present else 'absent'
            attendance_id, recorded_status, action = Attendance.record_scan_result(
                session_id,
                student['student_id'],
                status,
            )
            
            record = {
                'attendance_id': attendance_id,
                'student_id': student['student_id'],
                'name': student['student_name'],
                'email': student.get('email', ''),
                'status': recorded_status
            }
            
            if recorded_status == 'present':
                if student['student_id'] in confidence_map:
                    record['confidence'] = confidence_map[student['student_id']]
                present_students.append(record)
                if action == "upgraded":
                    upgraded_students.append(record)
                    retract_absence(attendance_id)
            else:
                absent_students.append(record)
                if action == "created":
                    new_absent_students.append(record)
        
        notify_absences(
            {"course_name": course_name, "session_date": session_date},
            new_absent_students,
        )

        return {
            'success': True,
            'message': 'Présence vérifiée et enregistrée avec succès',
            'session_id': session_id,
            'saved_to_db': True,
            'total_students': len(students),
            'present': len(present_students),
            'absent': len(absent_students),
            'present_students': present_students,
            'absent_students': absent_students,
            'upgraded_students': upgraded_students,
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not verify attendance")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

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
    try:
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

        success = Attendance.update_status(attendance_id, data.status, manually_set=True)
        if not success:
            raise RuntimeError("Attendance update returned false")

        if previous and previous.get("status") != data.status:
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
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not update attendance status")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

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
        excused = [
            r for r in attendance_records
            if r['status'] == 'absent' and r.get('justification_status') == 'approved'
        ]
        absent = [
            r for r in attendance_records
            if r['status'] == 'absent' and r.get('justification_status') != 'approved'
        ]
        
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
            'excused_count': len(excused),
            'present_students': [{'attendance_id': p.get('attendance_id'), 'student_id': p['student_id'], 'name': p['student_name'], 'email': p['email']} for p in present],
            'absent_students': [{'attendance_id': a.get('attendance_id'), 'student_id': a['student_id'], 'name': a['student_name'], 'email': a['email']} for a in absent]
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not load session attendance")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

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
        excused_count = len([
            r for r in records
            if r.get('status') == 'absent' and r.get('justification_status') == 'approved'
        ])
        absent_count = len([
            r for r in records
            if r.get('status') == 'absent' and r.get('justification_status') != 'approved'
        ])
        
        # Calcul du taux d'assiduité global (en %)
        rate_denominator = total_sessions - excused_count
        attendance_rate = (
            round((present_count / rate_denominator * 100), 1)
            if rate_denominator > 0
            else 100.0
        )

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
            'excused_count': excused_count,
            'attendance_rate': attendance_rate
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not load student attendance")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.get(
    "/sessions",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def get_all_sessions(current_user: dict = Depends(get_current_user)):
    """Récupérer l'historique complet des sessions avec statistiques"""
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
    except Exception as error:
        logger.exception("Could not load sessions")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.get("/absents", dependencies=[Depends(require_roles("admin", "professor"))])
async def get_absents_summary(
    class_name: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    """Vue rapide des étudiants absents (excluant les absences justifiées et approuvées), filtrable par classe et scopée pour l'enseignant"""
    try:
        from models.database import db

        prof_join = ""
        prof_where = ""
        params = []

        if current_user["role"] != "admin":
            prof_join = """
                JOIN classes c ON c.class_code = s.class
                JOIN class_professors cp ON cp.class_id = c.class_id
                JOIN professors p ON p.professor_id = cp.professor_id
            """
            prof_where = " AND p.user_id = %s"
            params.append(current_user["user_id"])

        if class_name:
            prof_where += " AND s.class = %s"
            params.append(class_name)

        query = f"""
            SELECT 
                s.student_id,
                s.student_name,
                s.email,
                s.class,
                COUNT(a.attendance_id) AS total_absences,
                MAX(sess.session_date) AS last_absence_date,
                (
                    SELECT s_sub.course_name 
                    FROM attendance a_sub 
                    JOIN sessions s_sub ON s_sub.session_id = a_sub.session_id 
                    LEFT JOIN justifications j_sub ON j_sub.attendance_id = a_sub.attendance_id
                    WHERE a_sub.student_id = s.student_id
                      AND a_sub.status = 'absent'
                      AND (j_sub.status IS NULL OR j_sub.status <> 'approved')
                    ORDER BY s_sub.session_date DESC, s_sub.session_id DESC 
                    LIMIT 1
                ) AS last_course
            FROM students s
            {prof_join}
            JOIN attendance a ON s.student_id = a.student_id
            JOIN sessions sess ON a.session_id = sess.session_id
            LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            WHERE a.status = 'absent'
              AND (j.status IS NULL OR j.status != 'approved')
              {prof_where}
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
    except Exception as error:
        logger.exception("Could not load absences summary")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
