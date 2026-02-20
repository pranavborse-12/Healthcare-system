# 🏥 Smart Healthcare History & Disease Surveillance System

A production-ready, real-time healthcare platform with secure patient records, QR-based health cards, and AI-powered outbreak detection.

---

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────┐
│                    NGINX (Reverse Proxy)              │
│         Port 80/443 → routes /api/ and /ws/          │
└───────────────┬─────────────────────┬───────────────┘
                │                     │
        ┌───────▼──────┐    ┌────────▼─────────┐
        │  FastAPI      │    │   React Frontend  │
        │  Backend      │    │   (Vite + TW)     │
        │  :8000        │    │   :3000           │
        └───────┬───────┘    └──────────────────┘
                │
    ┌───────────┼───────────┐
    │           │           │
┌───▼───┐  ┌───▼───┐  ┌────▼───┐
│  PG   │  │ Redis │  │ WS Mgr │
│  DB   │  │  OTP  │  │ RT Push│
└───────┘  └───────┘  └────────┘
```

## 🔒 Security Architecture

| Feature | Implementation |
|---------|---------------|
| Patient Names | AES-256-CBC encrypted in DB |
| Diagnosis Notes | AES-256-CBC encrypted in DB |
| QR Code | Signed JWT (HS256) — no PII exposed |
| Passwords | Bcrypt hashed |
| API Auth | JWT Bearer tokens (access + refresh) |
| OTP Sessions | Redis TTL-based, single-use |
| CORS | Configured per environment |

## 🧬 Outbreak Detection Engine

### Algorithm 1: Moving Average Spike Detection
```
IF cases_last_7_days > 1.8 × avg_cases_last_30_days:
    → Create ALERT
    IF ratio > 3.0:
        → Escalate to CRITICAL
```

### Algorithm 2: Geographic Cluster Detection
```
IF count(cases within 3km radius, last 5 days) >= 15:
    → Create GEO_CLUSTER alert
    IF count >= 30:
        → Escalate to CRITICAL
```

Both algorithms run automatically via `BackgroundTasks` after every new diagnosis.

---

## 🗄️ Database Schema

```sql
users          → phone, email, role, password_hash
patients       → user_id, patient_code(7-digit), first_name_enc, age, gender, qr_token
diagnoses      → patient_id, doctor_id, disease, severity, status, notes_enc, lat/lng
hospitals      → name, address, lat, lng
outbreak_alerts→ disease, type, severity, case_count, lat/lng, is_active
disease_stats  → disease, date, counts (for aggregation)
audit_logs     → user_id, action, ip, resource
```

---

## 🚀 Quick Start (Local)

### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 16+
- Redis 7+

### Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your DB, Redis, Twilio credentials

# Create tables
python -c "from app.core.database import create_tables; create_tables()"

# Seed demo data (optional)
python scripts/seed_demo.py

# Run server
uvicorn main:app --reload --port 8000
```

### Frontend Setup
```bash
cd frontend

# Install
npm install

# Configure (optional)
echo "VITE_API_URL=http://localhost:8000/api/v1" > .env.local
echo "VITE_WS_URL=ws://localhost:8000" >> .env.local

# Run
npm run dev
```

Visit: http://localhost:3000

---

## 🐳 Docker Deployment (Recommended)

```bash
# Clone and configure
cp backend/.env.example backend/.env
# Edit backend/.env

# Build and start all services
docker-compose up --build -d

# Seed demo data
docker exec healthcare_backend python scripts/seed_demo.py

# Check logs
docker-compose logs -f backend
```

Services:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/api/docs

---

## 🔑 Demo Credentials (after seed)

| Role    | Phone          | Password     |
|---------|---------------|--------------|
| Patient | +911234567890  | Demo@1234!   |
| Doctor  | +919876543210  | Doctor@1234! |
| Admin   | +911111111111  | Admin@1234!  |

---

## 📡 WebSocket Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `new_diagnosis` | Server→Patient | `{disease_name, severity, status}` |
| `diagnosis_updated` | Server→Patient | `{id, status, severity}` |
| `new_diagnosis_admin` | Server→Admin | `{disease_name, patient_id, ...}` |
| `outbreak_alert` | Server→Admin+Doctor | `{disease, severity, case_count, ...}` |

Connect:
```javascript
// Patient
ws://localhost:8000/ws/patient/{patient_id}?token={jwt}

// Admin
ws://localhost:8000/ws/admin?token={jwt}

// Doctor/Nurse
ws://localhost:8000/ws/doctor?token={jwt}
```

---

## 📁 Folder Structure

```
healthcare-system/
├── backend/
│   ├── app/
│   │   ├── api/routes/
│   │   │   ├── auth.py          # OTP, register, login
│   │   │   ├── patients.py      # Profile, QR scan, search
│   │   │   ├── diagnoses.py     # CRUD + outbreak trigger
│   │   │   ├── admin.py         # Analytics, stats
│   │   │   ├── hospitals.py     # Hospital management
│   │   │   └── websockets.py    # WS endpoints
│   │   ├── analytics/
│   │   │   └── outbreak_engine.py  # Moving avg + geo-cluster
│   │   ├── core/
│   │   │   ├── config.py        # Settings
│   │   │   ├── database.py      # SQLAlchemy setup
│   │   │   ├── security.py      # JWT, AES, bcrypt
│   │   │   └── deps.py          # Auth dependencies
│   │   ├── models/
│   │   │   └── models.py        # All DB models
│   │   ├── schemas/
│   │   │   └── schemas.py       # Pydantic schemas
│   │   ├── services/
│   │   │   ├── otp_service.py   # OTP + email
│   │   │   └── qr_service.py    # QR generation
│   │   └── websockets/
│   │       └── manager.py       # WS connection manager
│   ├── scripts/
│   │   └── seed_demo.py         # Demo data seed
│   ├── main.py                  # FastAPI app
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   └── src/
│       ├── components/
│       │   └── patient/
│       │       ├── HealthCard.jsx      # Flip card with QR
│       │       └── DiagnosisTimeline.jsx
│       ├── contexts/
│       │   └── AuthContext.jsx   # Zustand auth store
│       ├── hooks/
│       │   └── useWebSocket.js   # WS hook w/ reconnect
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── RegisterPage.jsx  # OTP → details → health card
│       │   ├── PatientDashboard.jsx
│       │   ├── DoctorDashboard.jsx
│       │   └── AdminDashboard.jsx
│       └── services/
│           └── api.js            # Axios client
│
├── docker-compose.yml
└── nginx.conf
```

---

## 🌐 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/send-otp` | None | Send OTP |
| POST | `/api/v1/auth/verify-otp` | None | Verify OTP |
| POST | `/api/v1/auth/register/patient` | None | Register patient |
| POST | `/api/v1/auth/login` | None | Login (get JWT) |
| GET | `/api/v1/patients/me` | Patient | Own profile |
| GET | `/api/v1/patients/me/health-card` | Patient | Health card + QR |
| GET | `/api/v1/patients/me/diagnoses` | Patient | Own history |
| GET | `/api/v1/patients/scan/{token}` | Doctor | Scan QR |
| POST | `/api/v1/diagnoses/` | Doctor | Add diagnosis |
| PATCH | `/api/v1/diagnoses/{id}` | Doctor | Update diagnosis |
| GET | `/api/v1/admin/stats` | Admin | Dashboard stats |
| GET | `/api/v1/admin/disease-trends` | Admin | Time series |
| GET | `/api/v1/admin/geo-heatmap` | Admin | Geo data |
| GET | `/api/v1/admin/outbreaks` | Admin | Outbreak alerts |

---

## 🛡️ Production Checklist

- [ ] Set strong `SECRET_KEY`, `AES_KEY`, `QR_SIGN_SECRET` in env
- [ ] Configure Twilio SMS credentials
- [ ] Configure SMTP for email verification
- [ ] Enable HTTPS (SSL cert via certbot/Let's Encrypt)
- [ ] Change `APP_ENV=production` (disables API docs)
- [ ] Set up database backups
- [ ] Configure `ALLOWED_HOSTS` in nginx
- [ ] Review and restrict CORS origins
- [ ] Set up monitoring (e.g., Sentry, Prometheus)
- [ ] Run `alembic` migrations in production (not auto-create)

---

## 📊 Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI, Python 3.12 |
| ORM | SQLAlchemy 2.0 |
| Database | PostgreSQL 16 |
| Cache/OTP | Redis 7 |
| Auth | JWT (python-jose) + Bcrypt |
| Encryption | AES-256-CBC (cryptography lib) |
| Real-time | WebSockets (native FastAPI) |
| SMS | Twilio |
| QR Code | python-qrcode |
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Map | Leaflet + React-Leaflet |
| State | Zustand |
| Forms | React Hook Form + Zod |
| HTTP | Axios |
| QR Scanner | html5-qrcode |
| Deployment | Docker + Docker Compose + Nginx |

---

Made with ❤️ — Production-scalable, hackathon-ready healthcare infrastructure.
