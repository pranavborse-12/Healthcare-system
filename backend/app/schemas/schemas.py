from datetime import datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, field_validator
import re


# ─── Auth Schemas ─────────────────────────────────────────────────────────────

class OTPRequest(BaseModel):
    phone: str = Field(..., pattern=r"^\+?[1-9]\d{9,14}$")


class OTPVerify(BaseModel):
    phone: str
    otp: str = Field(..., min_length=6, max_length=6)


class PatientRegister(BaseModel):
    phone: str
    otp_session: str          # Session token returned after OTP verify
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    age: int = Field(..., ge=0, le=150)
    gender: str = Field(..., pattern="^(male|female|other)$")
    email: EmailStr
    password: str = Field(..., min_length=8)
    blood_group: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one digit")
        if not re.search(r"[^A-Za-z0-9]", v):
            raise ValueError("Password must contain at least one special character")
        return v


class StaffRegister(BaseModel):
    phone: str
    email: EmailStr
    password: str = Field(..., min_length=8)
    role: str = Field(..., pattern="^(doctor|nurse|admin)$")
    first_name: str
    last_name: str
    hospital_id: Optional[str] = None


class LoginRequest(BaseModel):
    phone: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    user_id: str


# ─── Patient Schemas ──────────────────────────────────────────────────────────

class PatientProfile(BaseModel):
    id: str
    patient_code: str
    first_name: str
    last_name: str
    age: int
    gender: str
    blood_group: Optional[str]
    email: Optional[str]
    qr_token: str
    created_at: datetime

    class Config:
        from_attributes = True


class PatientSummary(BaseModel):
    """Safe summary for QR scan - limited exposure"""
    id: str
    patient_code: str
    first_name: str
    last_name: str
    age: int
    gender: str
    blood_group: Optional[str]
    active_diagnoses_count: int


# ─── Diagnosis Schemas ────────────────────────────────────────────────────────

class DiagnosisCreate(BaseModel):
    patient_id: str
    disease_name: str = Field(..., min_length=2, max_length=255)
    icd_code: Optional[str] = None
    severity: str = Field(..., pattern="^(mild|moderate|severe|critical)$")
    status: str = Field(..., pattern="^(active|recovered|under_treatment|chronic)$")
    notes: Optional[str] = None
    follow_up_date: Optional[datetime] = None
    hospital_id: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)


class DiagnosisOut(BaseModel):
    id: str
    patient_id: str
    disease_name: str
    icd_code: Optional[str]
    severity: str
    status: str
    notes: Optional[str]
    follow_up_date: Optional[datetime]
    latitude: Optional[float]
    longitude: Optional[float]
    diagnosed_at: datetime
    doctor_name: Optional[str]
    hospital_name: Optional[str]

    class Config:
        from_attributes = True


class DiagnosisUpdate(BaseModel):
    severity: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None
    follow_up_date: Optional[datetime] = None


# ─── Hospital Schemas ─────────────────────────────────────────────────────────

class HospitalCreate(BaseModel):
    name: str
    address: Optional[str] = None
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    city: Optional[str] = None
    state: Optional[str] = None


class HospitalOut(BaseModel):
    id: str
    name: str
    address: Optional[str]
    latitude: float
    longitude: float
    city: Optional[str]
    state: Optional[str]

    class Config:
        from_attributes = True


# ─── Outbreak Alert Schemas ───────────────────────────────────────────────────

class OutbreakAlertOut(BaseModel):
    id: str
    disease_name: str
    alert_type: str
    severity: str
    description: str
    case_count: int
    region: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Analytics Schemas ────────────────────────────────────────────────────────

class DiseaseTimeSeries(BaseModel):
    date: str
    case_count: int
    disease_name: str


class GeoCluster(BaseModel):
    latitude: float
    longitude: float
    case_count: int
    disease_name: str
    radius_km: float


class AdminStats(BaseModel):
    total_patients: int
    total_diagnoses: int
    active_cases: int
    recovered_cases: int
    active_outbreaks: int
    top_diseases: List[dict]
    recent_alerts: List[OutbreakAlertOut]


# ─── QR Schemas ──────────────────────────────────────────────────────────────

class QRScanResponse(BaseModel):
    patient: PatientSummary
    recent_diagnoses: List[DiagnosisOut]
