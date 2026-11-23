from fastapi import APIRouter, HTTPException, Depends
from core.deps import require_roles
from models.database import db

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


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
                    ROUND(100.0 * SUM(status = 'present') / NULLIF(COUNT(*), 0), 1),
                    0
                )
                FROM attendance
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
