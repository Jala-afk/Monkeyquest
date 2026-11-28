# Monkey Quest - privacy centre routes (VIRTUAL IDENTITY + data protection)
#   GET  /api/privacy/export          download everything stored about me (JSON)
#   POST /api/privacy/delete-account  permanently delete my account and data
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import DeleteAccountRequest
from app.security import get_current_user, verify_password
from app.services.privacy import delete_user, export_user_data

router = APIRouter(prefix="/api/privacy", tags=["privacy"])


@router.get("/export")
def export_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = export_user_data(db, user)
    filename = f"monkey-quest-data-{user.username}.json"
    return Response(
        content=json.dumps(data, indent=2, ensure_ascii=False),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/delete-account", status_code=204)
def delete_my_account(body: DeleteAccountRequest, user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    if body.confirm != "DELETE":
        raise HTTPException(400, 'Type DELETE to confirm')
    if not user.is_guest and user.has_password and not verify_password(body.password or "", user.password_hash):
        raise HTTPException(400, "Password is incorrect")
    delete_user(db, user)
    return Response(status_code=204)
