from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from typing import List, Optional
from pydantic import BaseModel
from models.student import Student
from models.session import Session, Attendance
from models.class_group import ClassGroup
from models.notification import notify_absences, retract_absence, retract_absences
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


class CheckInStartRequest(BaseModel):
    session_date: str
    course_name: str
    class_id: Optional[int] = None
    all_students: bool = False


class CheckInFinishRequest(BaseModel):
    session_id: int


def _validate_session_params(session_date: str, course_name: str) -> tuple[str, str]:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", session_date):
        raise HTTPException(status_code=400, detail="La date doit respecter le format YYYY-MM-DD")
    try:
        parsed_session_date = datetime.strptime(session_date, "%Y-%m-%d").date()
    except ValueError as error:
        raise HTTPException(status_code=400, detail="La date de la session est invalide") from error
    if parsed_session_date > datetime.now().date():
        raise HTTPException(status_code=400, detail="La date de la session ne peut pas être dans le futur")
    normalized_course = course_name.strip()
    if not 1 <= len(normalized_course) <= 100:
        raise HTTPException(
            status_code=400,
            detail="Le nom du cours doit contenir entre 1 et 100 caractères",
        )
    return session_date, normalized_course


def _resolve_attendance_scope(
    class_id: Optional[int],
    all_students: bool,
    current_user: dict,
) -> tuple[str, list]:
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
    return class_name, students


def _resolve_session_students(
    session_id: int,
    current_user: dict,
    include_embeddings: bool = True,
) -> tuple[dict, list]:
    session = Session.get_by_id(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session non trouvée")

    class_name = session["class"]
    if class_name == "All classes":
        if current_user["role"] != "admin":
            raise HTTPException(status_code=403, detail="Accès non autorisé")
        students = Student.get_all() if include_embeddings else Student.get_all_summary()
    else:
        if current_user["role"] != "admin" and not ClassGroup.professor_teaches_class_code(
            current_user["user_id"],
            class_name,
        ):
            raise HTTPException(status_code=403, detail="Accès non autorisé")
        students = (
            Student.get_by_class(class_name)
            if include_embeddings
            else Student.get_by_class_summary(class_name)
        )

    if not students:
        raise HTTPException(status_code=400, detail="Aucun étudiant inscrit dans cette session")
    return session, students


def _load_session_students_with_embeddings(class_name: str) -> list:
    if class_name == "All classes":
        return Student.get_all() or []
    return Student.get_by_class(class_name) or []


def _build_checkin_roster(session_id: int, students: list) -> tuple[list, list]:
    existing_rows = Attendance.get_by_session(session_id) or []
    existing_by_student = {row["student_id"]: row for row in existing_rows}

    checked_in = []
    pending = []
    for student in students:
        sid = student["student_id"]
        existing = existing_by_student.get(sid)
        if existing and existing.get("status") == "present":
            checked_in.append({
                "attendance_id": existing.get("attendance_id"),
                "student_id": sid,
                "name": student["student_name"],
                "email": student.get("email", ""),
                "status": "present",
            })
        else:
            pending.append({
                "attendance_id": existing.get("attendance_id") if existing else None,
                "student_id": sid,
                "name": student["student_name"],
                "email": student.get("email", ""),
                "status": existing.get("status", "pending") if existing else "pending",
            })
    return checked_in, pending

def _batch_match(embeddings, students, cache_key=None, students_loader=None):
    try:
        if cache_key is None and students_loader is None:
            res = face_engine.batch_match(embeddings, students)
        else:
            res = face_engine.batch_match(
                embeddings,
                students,
                cache_key=cache_key,
                students_loader=students_loader,
            )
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
            if cache_key is None and students_loader is None:
                student, score = face_engine.find_student_by_embedding(emb, students)
            else:
                student, score = face_engine.find_student_by_embedding(
                    emb,
                    students,
                    cache_key=cache_key,
                    students_loader=students_loader,
                )
            if student:
                s_id = student['student_id']
                detected.add(s_id)
                if s_id not in conf or score > conf[s_id]:
                    conf[s_id] = float(score)
        except Exception:
            continue
    return detected, conf


def _persist_verify_attendance(
    session_id: int,
    course_name: str,
    session_date: str,
    students: list,
    detected_students: set,
    confidence_map: dict,
) -> tuple[list, list, list]:
    present_students = []
    absent_students = []
    upgraded_students = []
    new_absent_students = []
    upgraded_ids = []

    scan_items = [
        (
            student['student_id'],
            'present' if student['student_id'] in detected_students else 'absent',
        )
        for student in students
    ]
    scan_results = Attendance.record_scan_results_bulk(session_id, scan_items)

    for student, (attendance_id, recorded_status, action) in zip(students, scan_results):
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
                upgraded_ids.append(attendance_id)
        else:
            absent_students.append(record)
            if action == "created":
                new_absent_students.append(record)

    if upgraded_ids:
        retract_absences(upgraded_ids)

    notify_absences(
        {"course_name": course_name, "session_date": session_date},
        new_absent_students,
    )
    return present_students, absent_students, upgraded_students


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
        session_date, course_name = _validate_session_params(session_date, course_name)
        class_name, students = await asyncio.to_thread(
            _resolve_attendance_scope,
            class_id,
            all_students,
            current_user,
        )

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
            session_id = await asyncio.to_thread(Session.create, session_date, course_name, class_name)
            if session_id is None:
                raise RuntimeError("Session creation returned no identifier")
        except HTTPException:
            raise
        except Exception as error:
            logger.exception("Could not create attendance session")
            raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
        
        # Comparer les visages détectés avec les étudiants enregistrés
        detected_students, confidence_map = await asyncio.to_thread(
            _batch_match, embeddings, students, cache_key=class_name
        )
        
        # Enregistrer les présences dans MySQL et préparer les listes avec les identifiants
        present_students, absent_students, upgraded_students = await asyncio.to_thread(
            _persist_verify_attendance,
            session_id,
            course_name,
            session_date,
            students,
            detected_students,
            confidence_map,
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


@router.post("/checkin/start", status_code=201, dependencies=[Depends(require_roles("admin", "professor"))])
def start_checkin_session(
    data: CheckInStartRequest,
    current_user: dict = Depends(get_current_user),
):
    """Démarrer ou reprendre une séance de pointage individuel (mode pointeuse)."""
    try:
        session_date, course_name = _validate_session_params(data.session_date, data.course_name)
        class_name, students = _resolve_attendance_scope(data.class_id, data.all_students, current_user)

        session_id = Session.create(session_date, course_name, class_name)
        if session_id is None:
            raise RuntimeError("Session creation returned no identifier")

        checked_in, pending = _build_checkin_roster(session_id, students)
        return {
            "success": True,
            "session_id": session_id,
            "session_date": session_date,
            "course_name": course_name,
            "class": class_name,
            "total_students": len(students),
            "present_count": len(checked_in),
            "pending_count": len(pending),
            "checked_in_students": checked_in,
            "pending_students": pending,
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not start check-in session")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.post("/checkin/scan", dependencies=[Depends(require_roles("admin", "professor"))])
async def scan_checkin_frame(
    session_id: int = Form(...),
    frame: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Scanner un étudiant individuel devant la caméra sans marquer les autres absents."""
    try:
        session, students = await asyncio.to_thread(
            _resolve_session_students, session_id, current_user, False
        )
        class_name = session["class"]

        img, message = await validate_image_file(frame)
        if img is None:
            raise HTTPException(status_code=400, detail=message)

        embedding, status = await asyncio.to_thread(
            face_engine.extract_face_embedding_from_image, img
        )
        if embedding is None:
            if status == "Modèle IA non initialisé":
                raise HTTPException(status_code=503, detail="Modèle IA non initialisé")
            response_payload = {
                "success": True,
                "face_detected": False,
                "recognized": False,
                "message": "En attente d'un visage devant la caméra...",
            }
        else:
            detected_students, confidence_map = await asyncio.to_thread(
                _batch_match,
                [embedding],
                students,
                cache_key=class_name,
                students_loader=lambda: _load_session_students_with_embeddings(class_name),
            )
            if not detected_students:
                response_payload = {
                    "success": True,
                    "face_detected": True,
                    "recognized": False,
                    "message": "Visage non reconnu dans cette classe. Veuillez regarder face à la caméra.",
                }
            else:
                matched_student_id = next(iter(detected_students))
                matched_student = next(
                    (s for s in students if s["student_id"] == matched_student_id),
                    None,
                )
                if not matched_student:
                    response_payload = {
                        "success": True,
                        "face_detected": True,
                        "recognized": False,
                        "message": "Étudiant hors du périmètre de cette séance",
                    }
                else:
                    attendance_id, recorded_status, action = await asyncio.to_thread(
                        Attendance.record_scan_result,
                        session_id,
                        matched_student_id,
                        "present",
                    )
                    if action == "upgraded":
                        await asyncio.to_thread(retract_absence, attendance_id)

                    confidence = confidence_map.get(matched_student_id, 1.0)
                    already_checked_in = action == "unchanged" and recorded_status == "present"
                    if recorded_status == "absent":
                        scan_message = f"{matched_student['student_name']} est verrouillé manuellement comme absent"
                    elif already_checked_in:
                        scan_message = f"{matched_student['student_name']} déjà pointé"
                    else:
                        scan_message = f"Présence validée pour {matched_student['student_name']}"

                    response_payload = {
                        "success": True,
                        "face_detected": True,
                        "recognized": True,
                        "already_checked_in": already_checked_in,
                        "action": action,
                        "message": scan_message,
                        "student": {
                            "attendance_id": attendance_id,
                            "student_id": matched_student_id,
                            "name": matched_student["student_name"],
                            "email": matched_student.get("email", ""),
                            "status": recorded_status,
                            "confidence": confidence,
                        },
                    }

        checked_in, pending = await asyncio.to_thread(_build_checkin_roster, session_id, students)
        response_payload.update({
            "present_count": len(checked_in),
            "pending_count": len(pending),
            "total_students": len(students),
            "checked_in_students": checked_in,
            "pending_students": pending,
        })
        return response_payload
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not scan student check-in frame")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.post("/checkin/finish", dependencies=[Depends(require_roles("admin", "professor"))])
def finish_checkin_session(
    data: CheckInFinishRequest,
    current_user: dict = Depends(get_current_user),
):
    """Clôturer la séance de pointage et enregistrer les étudiants non pointés comme absents."""
    try:
        session, students = _resolve_session_students(data.session_id, current_user)
        present_students = []
        absent_students = []
        new_absent_students = []

        scan_items = [(student["student_id"], "absent") for student in students]
        scan_results = Attendance.record_scan_results_bulk(data.session_id, scan_items)

        for student, (attendance_id, recorded_status, action) in zip(students, scan_results):
            record = {
                "attendance_id": attendance_id,
                "student_id": student["student_id"],
                "name": student["student_name"],
                "email": student.get("email", ""),
                "status": recorded_status,
            }
            if recorded_status == "present":
                present_students.append(record)
            else:
                absent_students.append(record)
                if action == "created":
                    new_absent_students.append(record)

        notify_absences(
            {
                "course_name": session["course_name"],
                "session_date": str(session["session_date"]),
            },
            new_absent_students,
        )

        return {
            "success": True,
            "message": "Séance clôturée et absences enregistrées avec succès",
            "session_id": data.session_id,
            "saved_to_db": True,
            "total_students": len(students),
            "present": len(present_students),
            "absent": len(absent_students),
            "present_students": present_students,
            "absent_students": absent_students,
            "upgraded_students": [],
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not finalize check-in session")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.put(
    "/{attendance_id}/status",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
def update_attendance_status(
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
def get_session_attendance(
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

def build_student_attendance_summary(student: dict, records: list) -> dict:
    """Build student attendance totals, excused-adjusted rate, and per-course stats."""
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

    rate_denominator = total_sessions - excused_count
    if total_sessions == 0:
        attendance_rate = 0.0
    elif rate_denominator > 0:
        attendance_rate = round((present_count / rate_denominator * 100), 1)
    else:
        attendance_rate = 100.0

    grouped_courses: dict[str, dict] = {}
    for record in records:
        course = (record.get("course_name") or "General").strip() or "General"
        bucket = grouped_courses.setdefault(
            course,
            {
                "course_name": course,
                "total_sessions": 0,
                "present_count": 0,
                "absent_count": 0,
                "excused_count": 0,
            },
        )
        bucket["total_sessions"] += 1
        if record.get("status") == "present":
            bucket["present_count"] += 1
        elif record.get("status") == "absent" and record.get("justification_status") == "approved":
            bucket["excused_count"] += 1
        else:
            bucket["absent_count"] += 1

    course_stats = []
    for bucket in grouped_courses.values():
        denom = bucket["total_sessions"] - bucket["excused_count"]
        bucket["attendance_rate"] = (
            round((bucket["present_count"] / denom) * 100, 1)
            if denom > 0
            else 100.0
        )
        course_stats.append(bucket)
    course_stats.sort(key=lambda item: (-item["total_sessions"], item["course_name"]))

    return {
        'success': True,
        'student': {
            'student_id': student['student_id'],
            'name': student['student_name'],
            'email': student['email'],
            'class': student.get('class', ''),
        },
        'attendance_history': records,
        'total_sessions': total_sessions,
        'present_count': present_count,
        'absent_count': absent_count,
        'excused_count': excused_count,
        'attendance_rate': attendance_rate,
        'course_stats': course_stats,
    }


@router.get("/student/{student_id}")
def get_student_attendance(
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

        return build_student_attendance_summary(student, records)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not load student attendance")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.get(
    "/sessions",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
def get_all_sessions(current_user: dict = Depends(get_current_user)):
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
def get_absents_summary(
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
                scoped.student_id,
                scoped.student_name,
                scoped.email,
                scoped.class,
                scoped.total_absences,
                scoped.last_absence_date,
                lc.last_course
            FROM (
                SELECT
                    s.student_id,
                    s.student_name,
                    s.email,
                    s.class,
                    COUNT(a.attendance_id) AS total_absences,
                    MAX(sess.session_date) AS last_absence_date
                FROM students s
                {prof_join}
                JOIN attendance a ON s.student_id = a.student_id
                JOIN sessions sess ON a.session_id = sess.session_id
                LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
                WHERE a.status = 'absent'
                  AND (j.status IS NULL OR j.status != 'approved')
                  {prof_where}
                GROUP BY s.student_id, s.student_name, s.email, s.class
            ) scoped
            LEFT JOIN (
                SELECT student_id, course_name AS last_course
                FROM (
                    SELECT
                        a_sub.student_id,
                        s_sub.course_name,
                        ROW_NUMBER() OVER (
                            PARTITION BY a_sub.student_id
                            ORDER BY s_sub.session_date DESC, s_sub.session_id DESC
                        ) AS rn
                    FROM attendance a_sub
                    JOIN sessions s_sub ON s_sub.session_id = a_sub.session_id
                    LEFT JOIN justifications j_sub ON j_sub.attendance_id = a_sub.attendance_id
                    WHERE a_sub.status = 'absent'
                      AND (j_sub.status IS NULL OR j_sub.status <> 'approved')
                ) ranked
                WHERE rn = 1
            ) lc ON lc.student_id = scoped.student_id
            ORDER BY scoped.total_absences DESC, scoped.student_name ASC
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
