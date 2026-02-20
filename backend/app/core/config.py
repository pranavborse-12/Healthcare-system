from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql://postgres:password@localhost:5432/healthcare_db"

    # Security
    SECRET_KEY: str = "change-this-in-production-must-be-32-chars-minimum"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # AES
    AES_KEY: str = "change-this-32-byte-aes-key-here"

    # Twilio
    TWILIO_ACCOUNT_SID: Optional[str] = None
    TWILIO_AUTH_TOKEN: Optional[str] = None
    TWILIO_PHONE_NUMBER: Optional[str] = None

    # Email
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # App
    APP_ENV: str = "development"
    FRONTEND_URL: str = "http://localhost:3000"
    QR_SIGN_SECRET: str = "change-this-qr-secret"

    # Outbreak thresholds
    OUTBREAK_MOVING_AVG_MULTIPLIER: float = 1.8
    OUTBREAK_GEO_CLUSTER_CASES: int = 15
    OUTBREAK_GEO_CLUSTER_RADIUS_KM: float = 3.0
    OUTBREAK_GEO_CLUSTER_DAYS: int = 5

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
