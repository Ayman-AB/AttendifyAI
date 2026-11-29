import asyncio
import os
import re
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field

from core.deps import get_current_user, require_roles
from models.justification import Justification
from models.notification import notify_justification_submitted, notify_justification_decided


router = APIRouter(prefix="/api/justifications", tags=["justifications"])
MAX_EVIDENCE_SIZE = 5 * 1024 * 1024
ALLOWED_EVIDENCE_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}
ALLOWED_REASONS = {"illness", "family_emergency", "transport", "other"}


class ReviewRequest(BaseModel):
    status: Literal["approved", "rejected"]
    admin_response: str = Field(default="", max_length=2000)


@router.get("/mine", dependencies=[Depends(require_roles("student"))])
def get_my_justifications(current_user: dict = Depends(get_current_user)):
    student_id = current_user.get("student_id")
    if student_id is None:
        raise HTTPException(status_code=403, detail="Compte étudiant non lié à un étudiant")
    return {
        "success": True,
        "absences": Justification.get_student_absences(student_id),
    }


@router.post("", status_code=201, dependencies=[Depends(require_roles("student"))])
@router.post("/", status_code=201, dependencies=[Depends(require_roles("student"))])
async def submit_justification(
    attendance_id: int = Form(...),
    reason: str = Form(...),
    explanation: str = Form(...),
    evidence: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user),
):
    student_id = current_user.get("student_id")
    if student_id is None:
        raise HTTPException(status_code=403, detail="Compte étudiant non lié à un étudiant")
    if reason not in ALLOWED_REASONS:
        raise HTTPException(status_code=400, detail="Motif de justification invalide")

    explanation = explanation.strip()
    if not explanation or len(explanation) > 2000:
        raise HTTPException(status_code=400, detail="L'explication doit contenir entre 1 et 2000 caractères")

    attendance = await asyncio.to_thread(Justification.get_for_attendance, attendance_id, student_id)
    if not attendance or attendance["status"] != "absent":
        raise HTTPException(status_code=404, detail="Absence non trouvée pour cet étudiant")

    evidence_data = None
    evidence_filename = None
    evidence_content_type = None
    if evidence is not None:
        original_filename = os.path.basename((evidence.filename or "").replace("\\", "/"))
        extension = os.path.splitext(original_filename)[1].lower()
        expected_content_type = ALLOWED_EVIDENCE_TYPES.get(extension)
        if not expected_content_type or evidence.content_type != expected_content_type:
            raise HTTPException(status_code=400, detail="Le justificatif doit être un fichier PDF, JPG ou PNG")
        evidence_data = await evidence.read(MAX_EVIDENCE_SIZE + 1)
        if not evidence_data or len(evidence_data) > MAX_EVIDENCE_SIZE:
            raise HTTPException(status_code=400, detail="Le justificatif ne peut pas dépasser 5 Mo")
        evidence_filename = re.sub(r"[^A-Za-z0-9._-]", "_", original_filename)[:255]
        evidence_content_type = expected_content_type

    try:
        justification_id = await asyncio.to_thread(
            Justification.create,
            attendance_id,
            student_id,
            reason,
            explanation,
            evidence_data,
            evidence_filename,
            evidence_content_type,
        )
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error

    student_name = current_user.get("full_name") or "Un étudiant"
    await asyncio.to_thread(notify_justification_submitted, justification_id, student_name)

    return {"success": True, "justification_id": justification_id}


@router.get("/admin", dependencies=[Depends(require_roles("admin"))])
def get_admin_justifications():
    return {"success": True, "justifications": Justification.get_admin_list()}


@router.patch("/{justification_id}/review", dependencies=[Depends(require_roles("admin"))])
def review_justification(
    justification_id: int,
    data: ReviewRequest,
    current_user: dict = Depends(get_current_user),
):
    admin_response = data.admin_response.strip()
    if data.status == "rejected" and not admin_response:
        raise HTTPException(status_code=400, detail="Veuillez expliquer le refus")

    result = Justification.review(
        justification_id,
        data.status,
        admin_response,
        current_user["user_id"],
    )
    if result == "not_found":
        raise HTTPException(status_code=404, detail="Justification non trouvée")
    if result == "already_reviewed":
        raise HTTPException(status_code=409, detail="Cette justification a déjà été traitée")

    try:
        justification = Justification.get_by_id(justification_id)
        if justification and justification.get("student_id"):
            notify_justification_decided(justification_id, justification["student_id"], data.status == "approved")
    except Exception as e:
        print(f"⚠️ notify_justification_decided: {e}")

    return {"success": True, "message": "Justification traitée"}


@router.get("/{justification_id}/evidence")
def get_justification_evidence(
    justification_id: int,
    current_user: dict = Depends(get_current_user),
):
    justification = Justification.get_by_id(justification_id)
    if not justification:
        raise HTTPException(status_code=404, detail="Justification non trouvée")
    if (
        current_user.get("role") != "admin"
        and current_user.get("student_id") != justification["student_id"]
    ):
        raise HTTPException(status_code=403, detail="Accès non autorisé")
    if not justification["evidence"]:
        raise HTTPException(status_code=404, detail="Aucun justificatif joint")

    filename = justification["evidence_filename"] or "justification"
    return Response(
        content=justification["evidence"],
        media_type=justification["evidence_content_type"],
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
