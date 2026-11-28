from typing import Dict, Any
from fastapi import Request, HTTPException, Depends
from core.security import decode_access_token
from models import user as user_model
from models.database import db

def get_current_user(request: Request) -> Dict[str, Any]:
    """
    Authenticate the current user using the access_token httpOnly cookie.
    Loads the user from the database and verifies active status.
    Never returns password_hash.
    """
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Non authentifié")
    
    try:
        payload = decode_access_token(token)
        sub = payload.get("sub")
        if sub is None:
            raise HTTPException(status_code=401, detail="Jeton invalide")
        user_id = int(sub)
    except Exception:
        raise HTTPException(status_code=401, detail="Jeton invalide ou expiré")
    
    query = """
        SELECT u.*, s.student_id, s.class
        FROM users u
        LEFT JOIN students s ON s.user_id = u.user_id
        WHERE u.user_id = %s
    """
    try:
        user = db.fetch_one(query, (user_id,))
    except Exception as e:
        raise HTTPException(status_code=503, detail="Database service unavailable")
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=401, detail="Utilisateur introuvable ou inactif")
    
    user.pop("password_hash", None)
    if user.get("role") == "student":
        if user.get("student_id") is None:
            user.pop("class", None)
            user["student_id"] = None
    else:
        user.pop("student_id", None)
        user.pop("class", None)
    return user

def require_roles(*roles: str):
    """Dependency factory checking that current user belongs to one of the authorized roles."""
    def role_checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if current_user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Accès non autorisé")
        return current_user
    return role_checker
