import base64
import hashlib
import hmac
import json
import os
from datetime import datetime, timedelta
from typing import Optional, Union

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.backends import default_backend
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ─── Password Hashing ────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


# ─── JWT Tokens ──────────────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except JWTError:
        return None


# ─── QR Signed Tokens ────────────────────────────────────────────────────────

def create_qr_token(patient_id: str, patient_code: str) -> str:
    """
    Creates a signed token for QR code. Does NOT include personal data.
    Only references patient by ID and code.
    """
    payload = {
        "pid": patient_id,
        "code": patient_code,
        "iat": int(datetime.utcnow().timestamp()),
        "type": "qr"
    }
    return jwt.encode(payload, settings.QR_SIGN_SECRET, algorithm="HS256")


def verify_qr_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.QR_SIGN_SECRET, algorithms=["HS256"])
        if payload.get("type") != "qr":
            return None
        return payload
    except JWTError:
        return None


# ─── AES-256 Encryption ──────────────────────────────────────────────────────

def _get_aes_key() -> bytes:
    key = settings.AES_KEY.encode("utf-8")
    # Ensure 32 bytes for AES-256
    return hashlib.sha256(key).digest()


def encrypt_field(plaintext: str) -> str:
    """Encrypts a string field using AES-256-CBC. Returns base64-encoded result."""
    if not plaintext:
        return plaintext
    key = _get_aes_key()
    iv = os.urandom(16)
    padded = _pkcs7_pad(plaintext.encode("utf-8"))
    cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
    encryptor = cipher.encryptor()
    ct = encryptor.update(padded) + encryptor.finalize()
    return base64.b64encode(iv + ct).decode("utf-8")


def decrypt_field(ciphertext: str) -> str:
    """Decrypts a base64-encoded AES-256-CBC encrypted field."""
    if not ciphertext:
        return ciphertext
    try:
        key = _get_aes_key()
        raw = base64.b64decode(ciphertext)
        iv = raw[:16]
        ct = raw[16:]
        cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
        decryptor = cipher.decryptor()
        padded = decryptor.update(ct) + decryptor.finalize()
        return _pkcs7_unpad(padded).decode("utf-8")
    except Exception:
        return ""


def _pkcs7_pad(data: bytes, block_size: int = 16) -> bytes:
    pad_len = block_size - (len(data) % block_size)
    return data + bytes([pad_len] * pad_len)


def _pkcs7_unpad(data: bytes) -> bytes:
    pad_len = data[-1]
    return data[:-pad_len]
