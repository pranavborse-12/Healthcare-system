"""
Demo seed script — creates demo users and sample data.
Run: python scripts/seed_demo.py
"""
import sys
sys.path.insert(0, '.')

from app.core.database import SessionLocal, create_tables
from app.core.security import hash_password, encrypt_field, create_qr_token
from app.models.models import User, Patient, Diagnosis, Hospital, UserRole, SeverityLevel, DiagnosisStatus
from app.services.qr_service import generate_patient_code
import uuid
from datetime import datetime, timedelta
import random

DISEASES = [
    ("Dengue Fever", "A90", ["mild","moderate","severe"]),
    ("Malaria", "B50", ["mild","moderate","severe","critical"]),
    ("COVID-19", "U07.1", ["mild","moderate","severe"]),
    ("Typhoid", "A01.0", ["mild","moderate"]),
    ("Cholera", "A00", ["moderate","severe"]),
    ("Influenza", "J11", ["mild","moderate"]),
]

def seed():
    create_tables()
    db = SessionLocal()

    try:
        # Create hospital
        hospital = Hospital(
            name="City General Hospital",
            address="123 Medical Road, Healthcare District",
            latitude=19.0760,
            longitude=72.8777,
            city="Mumbai",
            state="Maharashtra",
        )
        db.add(hospital)
        db.flush()

        # Admin user
        admin = User(phone="+911111111111", email="admin@healthtrack.io",
                     password_hash=hash_password("Admin@1234!"), role=UserRole.ADMIN)
        db.add(admin)

        # Doctor user
        doctor = User(phone="+919876543210", email="doctor@healthtrack.io",
                      password_hash=hash_password("Doctor@1234!"), role=UserRole.DOCTOR)
        db.add(doctor)
        db.flush()

        # Patient users
        patients_data = [
            ("+911234567890", "John", "Doe", 35, "male", "A+"),
            ("+911234567891", "Priya", "Sharma", 28, "female", "B+"),
            ("+911234567892", "Raj", "Kumar", 45, "male", "O+"),
        ]

        for phone, fn, ln, age, gender, bg in patients_data:
            user = User(phone=phone, email=f"{fn.lower()}@example.com",
                        password_hash=hash_password("Demo@1234!"), role=UserRole.PATIENT)
            db.add(user)
            db.flush()

            code = generate_patient_code(db)
            qr_token = create_qr_token(str(user.id), code)
            patient = Patient(
                user_id=user.id,
                patient_code=code,
                first_name_enc=encrypt_field(fn),
                last_name_enc=encrypt_field(ln),
                age=age,
                gender=gender,
                blood_group=bg,
                qr_token=qr_token,
            )
            db.add(patient)
            db.flush()

            # Add 10-20 random diagnoses per patient
            for i in range(random.randint(10, 20)):
                disease_name, icd, severities = random.choice(DISEASES)
                days_ago = random.randint(0, 90)
                lat_jitter = random.uniform(-0.05, 0.05)
                lon_jitter = random.uniform(-0.05, 0.05)

                status_choices = [DiagnosisStatus.ACTIVE, DiagnosisStatus.RECOVERED,
                                  DiagnosisStatus.UNDER_TREATMENT, DiagnosisStatus.CHRONIC]

                diag = Diagnosis(
                    patient_id=patient.id,
                    doctor_id=doctor.id,
                    hospital_id=hospital.id,
                    disease_name=disease_name,
                    icd_code=icd,
                    severity=SeverityLevel(random.choice(severities)),
                    status=random.choice(status_choices),
                    latitude=19.0760 + lat_jitter,
                    longitude=72.8777 + lon_jitter,
                    diagnosed_at=datetime.utcnow() - timedelta(days=days_ago),
                )
                db.add(diag)

        db.commit()
        print("✅ Demo data seeded successfully!")
        print("\nDemo credentials:")
        print("  Patient: +911234567890 / Demo@1234!")
        print("  Doctor:  +919876543210 / Doctor@1234!")
        print("  Admin:   +911111111111 / Admin@1234!")

    except Exception as e:
        db.rollback()
        print(f"❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
