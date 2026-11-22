from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from models.professor import Professor
from models import user as user_model
from models.database import db
from core.deps import require_roles

router = APIRouter(
    prefix="/api/professors",
    tags=["professors"],
    dependencies=[Depends(require_roles("admin"))]
)

# Pydantic models
class ProfessorCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(..., min_length=6)
    department: Optional[str] = None
    subject: Optional[str] = None

class ProfessorUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    department: Optional[str] = None
    subject: Optional[str] = None
    is_active: Optional[bool] = None

# Routes
@router.post("")
@router.post("/")
async def create_professor(data: ProfessorCreate):
    """Create a new professor (admin only)"""
    if user_model.get_by_email(data.email):
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    
    try:
        user_id = user_model.create(
            email=data.email,
            full_name=data.name,
            password=data.password,
            role="professor"
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Impossible de créer l'utilisateur")
    
    try:
        professor_id = Professor.create(
            user_id=user_id,
            name=data.name,
            department=data.department,
            subject=data.subject
        )
    except Exception as e:
        db.execute_query("DELETE FROM users WHERE user_id = %s", (user_id,))
        raise HTTPException(status_code=500, detail=f"Erreur lors de la création du professeur: {str(e)}")
    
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{professor_id}")
async def update_professor(professor_id: int, data: ProfessorUpdate):
    """Update professor"""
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
        
        return {
            "success": True,
            "message": "Professeur mis à jour avec succès"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
