import logging

from fastapi import APIRouter, HTTPException, Depends
from core.deps import get_current_user, require_roles
from models.database import db
from models.session import Attendance
from models.student import Student
from routes.attendance import build_student_attendance_summary

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
logger = logging.getLogger(__name__)


@router.get("/stats", dependencies=[Depends(require_roles("admin"))])
async def get_dashboard_stats():
    """Return live counts and attendance rate for the admin dashboard."""
    query = """
        SELECT
            (SELECT COUNT(*) FROM students) AS total_students,
            (SELECT COUNT(*) FROM professors) AS total_professors,
            (SELECT COUNT(*) FROM classes) AS total_classes,
            (
                SELECT COUNT(*)
                FROM sessions
                WHERE session_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
                  AND session_date < DATE_FORMAT(
                      DATE_ADD(CURDATE(), INTERVAL 1 MONTH),
                      '%Y-%m-01'
                  )
            ) AS sessions_this_month,
            (
                SELECT COALESCE(
                    ROUND(
                        100.0 * SUM(a.status = 'present')
                        / NULLIF(
                            SUM(
                                CASE WHEN a.status = 'absent' AND j.status = 'approved'
                                     THEN 0 ELSE 1 END
                            ),
                            0
                        ),
                        1
                    ),
                    0
                )
                FROM attendance a
                LEFT JOIN justifications j ON j.attendance_id = a.attendance_id
            ) AS attendance_rate
    """
    try:
        stats = db.fetch_one(query)
        if stats is None:
            raise RuntimeError("Could not load dashboard statistics")

        return {
            "success": True,
            "stats": {
                "total_students": stats["total_students"],
                "total_professors": stats["total_professors"],
                "total_classes": stats["total_classes"],
                "sessions_this_month": stats["sessions_this_month"],
                "attendance_rate": float(stats["attendance_rate"]),
            },
        }
    except Exception as error:
        logger.exception("Could not load dashboard statistics")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.get("/student/stats", dependencies=[Depends(require_roles("student"))])
async def get_student_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Return personal attendance dashboard statistics for the authenticated student."""
    student_id = current_user.get("student_id")
    if student_id is None:
        raise HTTPException(status_code=404, detail="Profil étudiant introuvable")

    try:
        student = Student.get_by_id(student_id)
        if not student:
            raise HTTPException(status_code=404, detail="Étudiant non trouvé")

        records = Attendance.get_by_student(student_id)
        return build_student_attendance_summary(student, records)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not load student dashboard statistics")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
