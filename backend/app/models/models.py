import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, Text,
    ForeignKey, Enum, Index, JSON
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, DeclarativeBase
import enum


class Base(DeclarativeBase):
    pass


class UserRole(str, enum.Enum):
    PATIENT = "patient"
    DOCTOR = "doctor"
    NURSE = "nurse"
    ADMIN = "admin"


class DiagnosisStatus(str, enum.Enum):
    ACTIVE = "active"
    RECOVERED = "recovered"
    UNDER_TREATMENT = "under_treatment"
    CHRONIC = "chronic"


class SeverityLevel(str, enum.Enum):
    MILD = "mild"
    MODERATE = "moderate"
    SEVERE = "severe"
    CRITICAL = "critical"


class OutbreakSeverity(str, enum.Enum):
    WARNING = "warning"
    ALERT = "alert"
    CRITICAL = "critical"


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=True, index=True)
    email_verified = Column(Boolean, default=False)
    password_hash = Column(String(255), nullable=True)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.PATIENT)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = relationship("Patient", back_populates="user", uselist=False)
    doctor_diagnoses = relationship("Diagnosis", back_populates="doctor", foreign_keys="Diagnosis.doctor_id")
    audit_logs = relationship("AuditLog", back_populates="user")


class Patient(Base):
    __tablename__ = "patients"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=False)
    patient_code = Column(String(7), unique=True, nullable=False, index=True)  # 7-digit human readable
    first_name_enc = Column(Text, nullable=False)   # AES encrypted
    last_name_enc = Column(Text, nullable=False)    # AES encrypted
    age = Column(Integer, nullable=False)
    gender = Column(String(20), nullable=False)
    blood_group = Column(String(5), nullable=True)
    qr_token = Column(Text, nullable=False)         # signed JWT token for QR
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="patient")
    diagnoses = relationship("Diagnosis", back_populates="patient")

    __table_args__ = (
        Index("idx_patient_code", "patient_code"),
    )


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    address = Column(Text, nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    diagnoses = relationship("Diagnosis", back_populates="hospital")


class Diagnosis(Base):
    __tablename__ = "diagnoses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=False, index=True)
    doctor_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    hospital_id = Column(UUID(as_uuid=True), ForeignKey("hospitals.id"), nullable=True)

    disease_name = Column(String(255), nullable=False, index=True)
    icd_code = Column(String(20), nullable=True)    # ICD-10 code
    severity = Column(Enum(SeverityLevel), nullable=False)
    status = Column(Enum(DiagnosisStatus), nullable=False, default=DiagnosisStatus.ACTIVE)
    notes_enc = Column(Text, nullable=True)         # AES encrypted diagnosis notes
    follow_up_date = Column(DateTime, nullable=True)

    # Geo data for outbreak detection
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    diagnosed_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = relationship("Patient", back_populates="diagnoses")
    doctor = relationship("User", back_populates="doctor_diagnoses", foreign_keys=[doctor_id])
    hospital = relationship("Hospital", back_populates="diagnoses")

    __table_args__ = (
        Index("idx_diagnosis_disease_date", "disease_name", "diagnosed_at"),
        Index("idx_diagnosis_geo", "latitude", "longitude"),
    )


class DiseaseStats(Base):
    __tablename__ = "disease_stats"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    disease_name = Column(String(255), nullable=False, index=True)
    date = Column(DateTime, nullable=False, index=True)
    case_count = Column(Integer, default=0)
    recovered_count = Column(Integer, default=0)
    active_count = Column(Integer, default=0)
    region = Column(String(100), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    __table_args__ = (
        Index("idx_stats_disease_date", "disease_name", "date"),
    )


class OutbreakAlert(Base):
    __tablename__ = "outbreak_alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    disease_name = Column(String(255), nullable=False, index=True)
    alert_type = Column(String(50), nullable=False)  # "moving_average" | "geo_cluster"
    severity = Column(Enum(OutbreakSeverity), nullable=False, default=OutbreakSeverity.WARNING)
    description = Column(Text, nullable=False)
    case_count = Column(Integer, nullable=False)
    region = Column(String(200), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    resolved_at = Column(DateTime, nullable=True)
    metadata_json = Column(JSON, nullable=True)

    __table_args__ = (
        Index("idx_outbreak_disease_active", "disease_name", "is_active"),
    )


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50), nullable=True)
    resource_id = Column(String(100), nullable=True)
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(Text, nullable=True)
    details = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    user = relationship("User", back_populates="audit_logs")
