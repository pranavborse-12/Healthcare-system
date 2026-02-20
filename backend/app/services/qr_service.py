import io
import random
import string
import qrcode
import base64
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy.orm import Session

from app.models.models import Patient
from app.core.security import create_qr_token


def generate_patient_code(db: Session) -> str:
    """Generates a unique 7-digit human-readable patient code."""
    while True:
        code = "".join(random.choices(string.digits, k=7))
        existing = db.query(Patient).filter(Patient.patient_code == code).first()
        if not existing:
            return code


def generate_qr_image(token: str) -> str:
    """Generates a QR code image from a signed token. Returns base64 PNG."""
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=4,
    )
    qr.add_data(token)
    qr.make(fit=True)

    img = qr.make_image(fill_color="#1e3a5f", back_color="white")

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    return base64.b64encode(buffer.read()).decode("utf-8")


def generate_health_card_data(
    patient_id: str,
    patient_code: str,
    first_name: str,
    last_name: str,
    age: int,
    gender: str,
    blood_group: str = None,
) -> dict:
    """Generates all data needed to render a digital health card."""
    qr_token = create_qr_token(patient_id, patient_code)
    qr_image_b64 = generate_qr_image(qr_token)

    return {
        "patient_id": patient_id,
        "patient_code": patient_code,
        "full_name": f"{first_name} {last_name}",
        "age": age,
        "gender": gender.capitalize(),
        "blood_group": blood_group or "N/A",
        "qr_token": qr_token,
        "qr_image_base64": qr_image_b64,
    }
