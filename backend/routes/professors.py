import logging

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from models.professor import Professor
from models.class_group import ClassGroup
from models import user as user_model
from models.database import db
from core.deps import require_roles

router = APIRouter(
    prefix="/api/professors",
    tags=["professors"],
    dependencies=[Depends(require_roles("admin"))]
)
logger = logging.getLogger(__name__)

# Pydantic models
class ProfessorCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(..., min_length=6)
    department: Optional[str] = None
    subject: Optional[str] = None
    class_ids: list[int] = Field(default_factory=list)

class ProfessorUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    department: Optional[str] = None
    subject: Optional[str] = None
    is_active: Optional[bool] = None
    class_ids: Optional[list[int]] = None

# Routes
@router.post("")
@router.post("/")
async def create_professor(data: ProfessorCreate):
    """Create a new professor (admin only)"""
    if len(data.class_ids) != len(set(data.class_ids)):
        raise HTTPException(status_code=400, detail="A class can only be selected once")

    try:
        existing_user = user_model.get_by_email(data.email)
    except Exception as error:
        logger.exception("Could not check professor email")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
    if existing_user:
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    
    try:
        user_id = user_model.create(
            email=data.email,
            full_name=data.name,
            password=data.password,
            role="professor"
        )
    except Exception:
        logger.exception("Could not create professor user")
        raise HTTPException(status_code=400, detail="Impossible de créer l'utilisateur")
    
    try:
        professor_id = Professor.create(
            user_id=user_id,
            name=data.name,
            department=data.department,
            subject=data.subject
        )
        if data.class_ids:
            ClassGroup.set_professor_classes(professor_id, data.class_ids)
    except ValueError as error:
        try:
            db.execute_query("DELETE FROM users WHERE user_id = %s", (user_id,))
        except Exception:
            logger.exception("Could not roll back professor user creation")
        raise HTTPException(status_code=400, detail=str(error)) from error
    except LookupError as error:
        try:
            db.execute_query("DELETE FROM users WHERE user_id = %s", (user_id,))
        except Exception:
            logger.exception("Could not roll back professor user creation")
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception:
        logger.exception("Could not create professor profile")
        try:
            db.execute_query("DELETE FROM users WHERE user_id = %s", (user_id,))
        except Exception:
            logger.exception("Could not roll back professor user creation")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur")
    
    return {
        "success": True,
        "message": "Professeur enregistré avec succès",
        "professor_id": professor_id
    }

@router.get("")
@router.get("/")
async def get_all_professors():
    """Get all professors"""
    try:
        professors = Professor.get_all()
        return {
            "success": True,
            "professors": professors or []
        }
    except Exception as error:
        logger.exception("Could not load professors")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.get("/{professor_id}")
async def get_professor(professor_id: int):
    """Get professor by ID"""
    try:
        professor = Professor.get_by_id(professor_id)
        if not professor:
            raise HTTPException(status_code=404, detail="Professeur non trouvé")
        
        return {
            "success": True,
            "professor": professor
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not load professor")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.put("/{professor_id}")
async def update_professor(professor_id: int, data: ProfessorUpdate):
    """Update professor"""
    if data.class_ids is not None and len(data.class_ids) != len(set(data.class_ids)):
        raise HTTPException(status_code=400, detail="A class can only be selected once")

    try:
        existing = Professor.get_by_id(professor_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Professeur non trouvé")
        
        if data.email and data.email != existing["email"]:
            if user_model.get_by_email(data.email):
                raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
        
        Professor.update(
            professor_id=professor_id,
            name=data.name,
            email=data.email,
            department=data.department,
            subject=data.subject,
            is_active=data.is_active
        )
        if data.class_ids is not None:
            ClassGroup.set_professor_classes(professor_id, data.class_ids)
        
        return {
            "success": True,
            "message": "Professeur mis à jour avec succès"
        }
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        logger.exception("Could not update professor")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error

@router.delete("/{professor_id}")
async def delete_professor(professor_id: int):
    """Delete professor"""
    try:
        existing = Professor.get_by_id(professor_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Professeur non trouvé")
        
        Professor.delete(professor_id)
        
        return {
            "success": True,
            "message": "Professeur supprimé avec succès"
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Could not delete professor")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
