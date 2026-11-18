from fastapi import APIRouter, HTTPException, Depends, Response
from pydantic import BaseModel, Field
from config import get_settings
from core.security import verify_password, create_access_token
from core.deps import get_current_user
from models import user as user_model

settings = get_settings()
router = APIRouter(prefix="/api/auth", tags=["auth"])

class LoginRequest(BaseModel):
    email: str
    password: str

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)

@router.post("/login")
async def login(credentials: LoginRequest, response: Response):
    user = user_model.get_by_email(credentials.email)
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    
    if not verify_password(credentials.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    
    token = create_access_token(user_id=user["user_id"], role=user["role"])
    max_age = settings.jwt_expire_minutes * 60
    
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=(not settings.debug),
        path="/",
        max_age=max_age
    )
    
    user_data = {
        "user_id": user["user_id"],
        "email": user["email"],
        "full_name": user["full_name"],
        "role": user["role"]
    }
    if user["role"] == "student":
        from models.database import db
        student_row = db.fetch_one("SELECT student_id, class FROM students WHERE user_id = %s", (user["user_id"],))
        if student_row:
            user_data["student_id"] = student_row["student_id"]
            user_data["class"] = student_row["class"]
    
    return {
        "success": True,
        "user": user_data
    }

@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie(
        key="access_token",
        path="/"
    )
    return {"success": True, "message": "Déconnexion réussie"}

@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "success": True,
        "user": current_user
    }

@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    current_user: dict = Depends(get_current_user)
):
    user = user_model.get_by_id(current_user["user_id"])
    if not user or not verify_password(data.current_password, user.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect")
    
    user_model.update_password(current_user["user_id"], data.new_password)
    return {
        "success": True,
        "message": "Mot de passe modifié avec succès"
    }
