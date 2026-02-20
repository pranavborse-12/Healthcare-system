import secrets
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from app.models.models import User, Patient, UserRole
from app.schemas.schemas import (
    OTPRequest, OTPVerify, PatientRegister, LoginRequest, TokenResponse, StaffRegister
)
from app.services.otp_service import (
    generate_otp, store_otp, verify_otp, create_otp_session, verify_otp_session,
    send_otp_sms, send_verification_email, store_email_token
)
from app.services.qr_service import generate_patient_code, generate_health_card_data
from app.core.security import encrypt_field, create_qr_token

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/send-otp")
async def send_otp(req: OTPRequest, db: Session = Depends(get_db)):
    otp = generate_otp()
    store_otp(req.phone, otp)
    sent = await send_otp_sms(req.phone, otp)
    if not sent:
        raise HTTPException(status_code=500, detail="Failed to send OTP")
    return {"message": "OTP sent successfully", "phone": req.phone}


@router.post("/verify-otp")
async def verify_otp_endpoint(req: OTPVerify, db: Session = Depends(get_db)):
    if not verify_otp(req.phone, req.otp):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    # Check if user already registered
    user = db.query(User).filter(User.phone == req.phone).first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="Phone already registered. Please log in.",
        )

    session_token = create_otp_session(req.phone)
    return {"message": "OTP verified", "otp_session": session_token}


@router.post("/register/patient", status_code=201)
async def register_patient(data: PatientRegister, db: Session = Depends(get_db)):
    # Verify OTP session
    phone = verify_otp_session(data.otp_session)
    if not phone or phone != data.phone:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP session")

    # Check email uniqueness
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already in use")

    # Create user
    user = User(
        phone=data.phone,
        email=data.email,
        password_hash=hash_password(data.password),
        role=UserRole.PATIENT,
    )
    db.add(user)
    db.flush()  # Get user.id

    # Generate patient code and QR
    patient_code = generate_patient_code(db)
    qr_token = create_qr_token(str(user.id), patient_code)

    # Create patient with encrypted sensitive fields
    patient = Patient(
        user_id=user.id,
        patient_code=patient_code,
        first_name_enc=encrypt_field(data.first_name),
        last_name_enc=encrypt_field(data.last_name),
        age=data.age,
        gender=data.gender,
        blood_group=data.blood_group,
        qr_token=qr_token,
    )
    db.add(patient)
    db.commit()

    # Send email verification
    email_token = secrets.token_urlsafe(32)
    store_email_token(data.email, email_token)
    await send_verification_email(data.email, email_token)

    # Generate health card data
    health_card = generate_health_card_data(
        str(user.id), patient_code,
        data.first_name, data.last_name,
        data.age, data.gender, data.blood_group
    )

    # Create access tokens
    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return {
        "message": "Registration successful",
        "tokens": {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
        },
        "health_card": health_card,
        "patient_code": patient_code,
    }


@router.post("/register/staff", status_code=201)
async def register_staff(data: StaffRegister, db: Session = Depends(get_db)):
    """Register doctor, nurse, or admin. In production, this should be admin-only."""
    if db.query(User).filter(User.phone == data.phone).first():
        raise HTTPException(status_code=400, detail="Phone already registered")
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already in use")

    role_map = {"doctor": UserRole.DOCTOR, "nurse": UserRole.NURSE, "admin": UserRole.ADMIN}
    user = User(
        phone=data.phone,
        email=data.email,
        password_hash=hash_password(data.password),
        role=role_map[data.role],
    )
    db.add(user)
    db.commit()

    return {"message": f"{data.role.capitalize()} registered successfully"}


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.phone == data.phone, User.is_active == True).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid phone number or password")

    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        role=user.role.value,
        user_id=str(user.id),
    )


@router.post("/refresh")
async def refresh_token(refresh_token: str, db: Session = Depends(get_db)):
    payload = decode_token(refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    new_access = create_access_token({"sub": str(user.id), "role": user.role.value})
    return {"access_token": new_access, "token_type": "bearer"}


@router.get("/verify-email")
async def verify_email(token: str, db: Session = Depends(get_db)):
    from app.services.otp_service import verify_email_token
    email = verify_email_token(token)
    if not email:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")

    user = db.query(User).filter(User.email == email).first()
    if user:
        user.email_verified = True
        db.commit()

    return {"message": "Email verified successfully"}
