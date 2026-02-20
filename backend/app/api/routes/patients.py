from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_patient_user, get_medical_staff
from app.core.security import decrypt_field, verify_qr_token
from app.models.models import User, Patient, Diagnosis, UserRole
from app.services.qr_service import generate_health_card_data

router = APIRouter(prefix="/patients", tags=["Patients"])


def patient_to_dict(patient: Patient, user: User) -> dict:
    return {
        "id": str(patient.id),
        "patient_code": patient.patient_code,
        "first_name": decrypt_field(patient.first_name_enc),
        "last_name": decrypt_field(patient.last_name_enc),
        "age": patient.age,
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "email": user.email,
        "email_verified": user.email_verified,
        "phone": user.phone,
        "qr_token": patient.qr_token,
        "created_at": patient.created_at.isoformat(),
    }


@router.get("/me")
async def get_my_profile(
    current_user: User = Depends(get_patient_user),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    return patient_to_dict(patient, current_user)


@router.get("/me/health-card")
async def get_health_card(
    current_user: User = Depends(get_patient_user),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found")

    first_name = decrypt_field(patient.first_name_enc)
    last_name = decrypt_field(patient.last_name_enc)

    card = generate_health_card_data(
        str(patient.id), patient.patient_code,
        first_name, last_name,
        patient.age, patient.gender, patient.blood_group
    )
    return card


@router.get("/me/diagnoses")
async def get_my_diagnoses(
    current_user: User = Depends(get_patient_user),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    diagnoses = (
        db.query(Diagnosis)
        .filter(Diagnosis.patient_id == patient.id)
        .order_by(Diagnosis.diagnosed_at.desc())
        .all()
    )

    result = []
    for d in diagnoses:
        doctor = db.query(User).filter(User.id == d.doctor_id).first()
        result.append({
            "id": str(d.id),
            "disease_name": d.disease_name,
            "icd_code": d.icd_code,
            "severity": d.severity.value,
            "status": d.status.value,
            "notes": decrypt_field(d.notes_enc) if d.notes_enc else None,
            "follow_up_date": d.follow_up_date.isoformat() if d.follow_up_date else None,
            "diagnosed_at": d.diagnosed_at.isoformat(),
            "doctor_id": str(d.doctor_id),
            "hospital_name": d.hospital.name if d.hospital else None,
        })
    return result


@router.get("/scan/{qr_token}")
async def scan_qr(
    qr_token: str,
    current_user: User = Depends(get_medical_staff),
    db: Session = Depends(get_db),
):
    """Scan a QR token and return patient summary (for doctors/nurses)."""
    payload = verify_qr_token(qr_token)
    if not payload:
        raise HTTPException(status_code=400, detail="Invalid or tampered QR token")

    patient_id = payload.get("pid")
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    user = patient.user

    # Get recent active diagnoses
    active_diagnoses = (
        db.query(Diagnosis)
        .filter(Diagnosis.patient_id == patient.id)
        .order_by(Diagnosis.diagnosed_at.desc())
        .limit(10)
        .all()
    )

    diagnoses_out = []
    for d in active_diagnoses:
        diagnoses_out.append({
            "id": str(d.id),
            "disease_name": d.disease_name,
            "severity": d.severity.value,
            "status": d.status.value,
            "diagnosed_at": d.diagnosed_at.isoformat(),
        })

    return {
        "patient": {
            "id": str(patient.id),
            "patient_code": patient.patient_code,
            "first_name": decrypt_field(patient.first_name_enc),
            "last_name": decrypt_field(patient.last_name_enc),
            "age": patient.age,
            "gender": patient.gender,
            "blood_group": patient.blood_group,
        },
        "recent_diagnoses": diagnoses_out,
    }


@router.get("/search")
async def search_patients(
    q: str,
    current_user: User = Depends(get_medical_staff),
    db: Session = Depends(get_db),
):
    """Search by patient code (for doctors)."""
    patient = db.query(Patient).filter(Patient.patient_code == q.strip()).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    return {
        "id": str(patient.id),
        "patient_code": patient.patient_code,
        "first_name": decrypt_field(patient.first_name_enc),
        "last_name": decrypt_field(patient.last_name_enc),
        "age": patient.age,
        "gender": patient.gender,
    }
