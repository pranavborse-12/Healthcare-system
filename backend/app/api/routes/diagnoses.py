from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_medical_staff, get_current_user
from app.core.security import encrypt_field, decrypt_field
from app.models.models import User, Patient, Diagnosis, DiagnosisStatus, SeverityLevel, UserRole
from app.schemas.schemas import DiagnosisCreate, DiagnosisUpdate
from app.analytics.outbreak_engine import run_outbreak_detection
from app.websockets.manager import manager

router = APIRouter(prefix="/diagnoses", tags=["Diagnoses"])


def serialize_alert(alert) -> dict:
    return {
        "id": str(alert.id),
        "disease_name": alert.disease_name,
        "alert_type": alert.alert_type,
        "severity": alert.severity.value,
        "description": alert.description,
        "case_count": alert.case_count,
        "region": alert.region,
        "latitude": alert.latitude,
        "longitude": alert.longitude,
        "created_at": alert.created_at.isoformat(),
    }


@router.post("/", status_code=201)
async def create_diagnosis(
    data: DiagnosisCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_medical_staff),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == data.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Validate enums
    try:
        severity = SeverityLevel(data.severity)
        status_val = DiagnosisStatus(data.status)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    diagnosis = Diagnosis(
        patient_id=data.patient_id,
        doctor_id=str(current_user.id),
        hospital_id=data.hospital_id,
        disease_name=data.disease_name.strip(),
        icd_code=data.icd_code,
        severity=severity,
        status=status_val,
        notes_enc=encrypt_field(data.notes) if data.notes else None,
        follow_up_date=data.follow_up_date,
        latitude=data.latitude,
        longitude=data.longitude,
        diagnosed_at=datetime.utcnow(),
    )
    db.add(diagnosis)
    db.commit()
    db.refresh(diagnosis)

    # Run outbreak detection & notify via WebSocket
    diagnosis_data = {
        "id": str(diagnosis.id),
        "patient_id": data.patient_id,
        "disease_name": diagnosis.disease_name,
        "severity": diagnosis.severity.value,
        "status": diagnosis.status.value,
        "diagnosed_at": diagnosis.diagnosed_at.isoformat(),
        "latitude": diagnosis.latitude,
        "longitude": diagnosis.longitude,
    }

    async def run_detection_and_notify():
        alerts = run_outbreak_detection(
            db, diagnosis.disease_name, diagnosis.latitude, diagnosis.longitude
        )
        alert_dicts = [serialize_alert(a) for a in alerts]
        await manager.notify_new_diagnosis(data.patient_id, diagnosis_data, alert_dicts)

    background_tasks.add_task(run_detection_and_notify)

    return {
        "id": str(diagnosis.id),
        "message": "Diagnosis recorded successfully",
        "outbreak_detection": "running",
    }


@router.patch("/{diagnosis_id}")
async def update_diagnosis(
    diagnosis_id: str,
    data: DiagnosisUpdate,
    current_user: User = Depends(get_medical_staff),
    db: Session = Depends(get_db),
):
    diagnosis = db.query(Diagnosis).filter(Diagnosis.id == diagnosis_id).first()
    if not diagnosis:
        raise HTTPException(status_code=404, detail="Diagnosis not found")

    if data.severity:
        diagnosis.severity = SeverityLevel(data.severity)
    if data.status:
        diagnosis.status = DiagnosisStatus(data.status)
    if data.notes is not None:
        diagnosis.notes_enc = encrypt_field(data.notes) if data.notes else None
    if data.follow_up_date is not None:
        diagnosis.follow_up_date = data.follow_up_date

    db.commit()
    db.refresh(diagnosis)

    # Notify patient of update
    update_event = {
        "id": str(diagnosis.id),
        "disease_name": diagnosis.disease_name,
        "severity": diagnosis.severity.value,
        "status": diagnosis.status.value,
        "updated": True,
    }
    await manager.notify_patient(str(diagnosis.patient_id), {
        "type": "diagnosis_updated",
        "data": update_event,
    })

    return {"message": "Diagnosis updated", "id": diagnosis_id}


@router.get("/patient/{patient_id}")
async def get_patient_diagnoses(
    patient_id: str,
    current_user: User = Depends(get_medical_staff),
    db: Session = Depends(get_db),
):
    diagnoses = (
        db.query(Diagnosis)
        .filter(Diagnosis.patient_id == patient_id)
        .order_by(Diagnosis.diagnosed_at.desc())
        .all()
    )

    result = []
    for d in diagnoses:
        result.append({
            "id": str(d.id),
            "disease_name": d.disease_name,
            "icd_code": d.icd_code,
            "severity": d.severity.value,
            "status": d.status.value,
            "notes": decrypt_field(d.notes_enc) if d.notes_enc else None,
            "follow_up_date": d.follow_up_date.isoformat() if d.follow_up_date else None,
            "latitude": d.latitude,
            "longitude": d.longitude,
            "diagnosed_at": d.diagnosed_at.isoformat(),
        })
    return result
