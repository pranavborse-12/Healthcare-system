import random
import string
import json
from datetime import datetime, timedelta
from typing import Optional

import redis
from app.core.config import settings

redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

OTP_EXPIRE_SECONDS = 300  # 5 minutes
OTP_SESSION_EXPIRE_SECONDS = 600  # 10 minutes


def generate_otp(length: int = 6) -> str:
    return "".join(random.choices(string.digits, k=length))


def store_otp(phone: str, otp: str) -> bool:
    key = f"otp:{phone}"
    redis_client.setex(key, OTP_EXPIRE_SECONDS, otp)
    return True


def verify_otp(phone: str, otp: str) -> bool:
    key = f"otp:{phone}"
    stored = redis_client.get(key)
    if stored and stored == otp:
        redis_client.delete(key)
        return True
    return False


def create_otp_session(phone: str) -> str:
    """After OTP verified, create a short-lived session token allowing registration."""
    import secrets
    session_token = secrets.token_urlsafe(32)
    key = f"otp_session:{session_token}"
    redis_client.setex(key, OTP_SESSION_EXPIRE_SECONDS, phone)
    return session_token


def verify_otp_session(session_token: str) -> Optional[str]:
    """Returns the phone number if session is valid."""
    key = f"otp_session:{session_token}"
    phone = redis_client.get(key)
    if phone:
        redis_client.delete(key)
        return phone
    return None


async def send_otp_sms(phone: str, otp: str) -> bool:
    """Send OTP via Twilio SMS. Falls back to console in dev."""
    if settings.APP_ENV == "development" or not settings.TWILIO_ACCOUNT_SID:
        print(f"[DEV MODE] OTP for {phone}: {otp}")
        return True

    try:
        from twilio.rest import Client
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        client.messages.create(
            body=f"Your HealthTrack verification code is: {otp}. Valid for 5 minutes.",
            from_=settings.TWILIO_PHONE_NUMBER,
            to=phone,
        )
        return True
    except Exception as e:
        print(f"SMS send failed: {e}")
        return False


async def send_verification_email(email: str, token: str) -> bool:
    """Send email verification link."""
    if settings.APP_ENV == "development":
        print(f"[DEV MODE] Email verification for {email}: token={token}")
        return True

    try:
        import smtplib
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart

        msg = MIMEMultipart("alternative")
        msg["Subject"] = "Verify your HealthTrack email"
        msg["From"] = settings.SMTP_USER
        msg["To"] = email

        verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
        html = f"""
        <html><body>
        <h2>Verify your email address</h2>
        <p>Click the link below to verify your email:</p>
        <a href="{verify_url}" style="background:#2563eb;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;">
            Verify Email
        </a>
        <p>This link expires in 24 hours.</p>
        </body></html>
        """
        msg.attach(MIMEText(html, "html"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_USER, email, msg.as_string())
        return True
    except Exception as e:
        print(f"Email send failed: {e}")
        return False


def store_email_token(email: str, token: str):
    key = f"email_verify:{token}"
    redis_client.setex(key, 86400, email)  # 24h


def verify_email_token(token: str) -> Optional[str]:
    key = f"email_verify:{token}"
    email = redis_client.get(key)
    if email:
        redis_client.delete(key)
        return email
    return None
