import logging

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core.deps import get_current_user, require_roles
from models.class_group import ClassGroup, FILIERE_OPTIONS

router = APIRouter(prefix="/api/classes", tags=["classes"])
logger = logging.getLogger(__name__)


class ClassCreateRequest(BaseModel):
    filiere_code: str
    year: str
    term: str = ""


class ClassAssignmentsRequest(BaseModel):
    student_ids: List[int] = Field(default_factory=list)
    professor_ids: List[int] = Field(default_factory=list)


@router.get("/options")
async def get_class_options():
    return {
        "success": True,
        "filieres": [
            {
                "code": code,
                "name": filiere["name"],
                "years": [
                    {"value": year, "label": label}
                    for year, label in filiere["years"].items()
                ],
                "note": (
                    "Taught entirely in English"
                    if code == "DEIS"
                    else None
                ),
            }
            for code, filiere in FILIERE_OPTIONS.items()
        ],
    }


@router.get("", dependencies=[Depends(require_roles("admin", "professor"))])
@router.get("/", dependencies=[Depends(require_roles("admin", "professor"))])
async def get_classes():
    try:
        return {"success": True, "classes": ClassGroup.get_all()}
    except Exception as error:
        logger.exception("Could not load classes")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.get(
    "/attendance-options",
    dependencies=[Depends(require_roles("admin", "professor"))],
)
async def get_attendance_class_options(current_user: dict = Depends(get_current_user)):
    try:
        return {
            "success": True,
            "classes": ClassGroup.get_attendance_options(
                current_user["user_id"],
                current_user["role"],
            ),
        }
    except Exception as error:
        logger.exception("Could not load attendance class options")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.post("", status_code=201, dependencies=[Depends(require_roles("admin"))])
@router.post("/", status_code=201, dependencies=[Depends(require_roles("admin"))])
async def create_class(data: ClassCreateRequest):
    try:
        class_group = ClassGroup.create(
            data.filiere_code,
            data.year,
            data.term.strip(),
        )
        return {"success": True, "class": class_group}
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except Exception as error:
        logger.exception("Could not create class")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error


@router.put(
    "/{class_id}/assignments",
    dependencies=[Depends(require_roles("admin"))],
)
async def update_class_assignments(class_id: int, data: ClassAssignmentsRequest):
    try:
        if len(data.student_ids) != len(set(data.student_ids)):
            raise ValueError("A student can only be selected once")
        if len(data.professor_ids) != len(set(data.professor_ids)):
            raise ValueError("A professor can only be selected once")

        class_group = ClassGroup.update_assignments(
            class_id,
            data.student_ids,
            data.professor_ids,
        )
        return {"success": True, "class": class_group}
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as error:
        logger.exception("Could not update class assignments")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur") from error
