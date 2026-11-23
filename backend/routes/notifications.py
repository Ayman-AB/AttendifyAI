from fastapi import APIRouter, Depends, Query
from core.deps import get_current_user
from models.database import db

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

@router.get("")
@router.get("/")
def get_notifications(
    unread_only: bool = False,
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["user_id"]
    where_clauses = ["user_id = %s"]
    params = [user_id]
    
    if unread_only:
        where_clauses.append("is_read = FALSE")
        
    where_sql = " AND ".join(where_clauses)
    query = f"""
        SELECT notification_id, type, title, message, link, is_read, created_at
        FROM notifications
        WHERE {where_sql}
        ORDER BY created_at DESC, notification_id DESC
        LIMIT %s OFFSET %s
    """
    params.extend([limit, offset])
    notifications = db.fetch_all(query, tuple(params))
    if notifications is None:
        notifications = []

    for item in notifications:
        item["is_read"] = bool(item.get("is_read"))
        if hasattr(item.get("created_at"), "isoformat"):
            item["created_at"] = item["created_at"].isoformat()

    count_row = db.fetch_one(
        "SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = %s AND is_read = FALSE",
        (user_id,)
    )
    unread_count = count_row["unread_count"] if count_row else 0

    return {
        "success": True,
        "notifications": notifications,
        "unread_count": unread_count
    }

@router.put("/read-all")
def mark_all_as_read(current_user: dict = Depends(get_current_user)):
    user_id = current_user["user_id"]
    db.execute_query(
        "UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = %s AND is_read = FALSE",
        (user_id,)
    )
    return {"success": True}

@router.put("/{notification_id}/read")
def mark_as_read(notification_id: int, current_user: dict = Depends(get_current_user)):
    user_id = current_user["user_id"]
    db.execute_query(
        "UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE notification_id = %s AND user_id = %s",
        (notification_id, user_id)
    )
    return {"success": True}
