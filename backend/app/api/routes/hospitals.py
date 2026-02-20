from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_medical_staff, get_admin_user
from app.models.models import User, Hospital
from app.schemas.schemas import HospitalCreate

router = APIRouter(prefix="/hospitals", tags=["Hospitals"])


@router.post("/", status_code=201)
async def create_hospital(
    data: HospitalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    hospital = Hospital(**data.model_dump())
    db.add(hospital)
    db.commit()
    db.refresh(hospital)
    return {"id": str(hospital.id), "name": hospital.name}


@router.get("/")
async def list_hospitals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_medical_staff),
):
    hospitals = db.query(Hospital).all()
    return [
        {
            "id": str(h.id),
            "name": h.name,
            "address": h.address,
            "latitude": h.latitude,
            "longitude": h.longitude,
            "city": h.city,
            "state": h.state,
        }
        for h in hospitals
    ]
