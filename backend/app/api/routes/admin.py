from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_

from app.core.database import get_db
from app.core.deps import get_admin_user
from app.models.models import User, Patient, Diagnosis, OutbreakAlert, DiagnosisStatus

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats")
async def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    total_patients = db.query(func.count(Patient.id)).scalar()
    total_diagnoses = db.query(func.count(Diagnosis.id)).scalar()
    active_cases = db.query(func.count(Diagnosis.id)).filter(
        Diagnosis.status == DiagnosisStatus.ACTIVE
    ).scalar()
    recovered_cases = db.query(func.count(Diagnosis.id)).filter(
        Diagnosis.status == DiagnosisStatus.RECOVERED
    ).scalar()
    active_outbreaks = db.query(func.count(OutbreakAlert.id)).filter(
        OutbreakAlert.is_active == True
    ).scalar()

    # Top diseases last 30 days
    since = datetime.utcnow() - timedelta(days=30)
    top_diseases = (
        db.query(Diagnosis.disease_name, func.count(Diagnosis.id).label("count"))
        .filter(Diagnosis.diagnosed_at >= since)
        .group_by(Diagnosis.disease_name)
        .order_by(func.count(Diagnosis.id).desc())
        .limit(10)
        .all()
    )

    # Recent alerts
    recent_alerts = (
        db.query(OutbreakAlert)
        .filter(OutbreakAlert.is_active == True)
        .order_by(OutbreakAlert.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "total_patients": total_patients,
        "total_diagnoses": total_diagnoses,
        "active_cases": active_cases,
        "recovered_cases": recovered_cases,
        "active_outbreaks": active_outbreaks,
        "top_diseases": [{"name": r[0], "count": r[1]} for r in top_diseases],
        "recent_alerts": [
            {
                "id": str(a.id),
                "disease_name": a.disease_name,
                "alert_type": a.alert_type,
                "severity": a.severity.value,
                "description": a.description,
                "case_count": a.case_count,
                "region": a.region,
                "latitude": a.latitude,
                "longitude": a.longitude,
                "is_active": a.is_active,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_alerts
        ],
    }


@router.get("/disease-trends")
async def get_disease_trends(
    disease: str = Query(...),
    days: int = Query(30, ge=7, le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    """Time series data for a specific disease."""
    since = datetime.utcnow() - timedelta(days=days)

    rows = (
        db.query(
            func.date_trunc("day", Diagnosis.diagnosed_at).label("date"),
            func.count(Diagnosis.id).label("count"),
        )
        .filter(
            Diagnosis.disease_name == disease,
            Diagnosis.diagnosed_at >= since,
        )
        .group_by(func.date_trunc("day", Diagnosis.diagnosed_at))
        .order_by(func.date_trunc("day", Diagnosis.diagnosed_at))
        .all()
    )

    return [{"date": r.date.strftime("%Y-%m-%d"), "count": r.count} for r in rows]


@router.get("/geo-heatmap")
async def get_geo_heatmap(
    days: int = Query(30, ge=1, le=365),
    disease: str = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    """Geo data for heatmap visualization."""
    since = datetime.utcnow() - timedelta(days=days)

    query = db.query(
        Diagnosis.latitude,
        Diagnosis.longitude,
        Diagnosis.disease_name,
        func.count(Diagnosis.id).label("count"),
    ).filter(
        Diagnosis.diagnosed_at >= since,
        Diagnosis.latitude.isnot(None),
        Diagnosis.longitude.isnot(None),
    )

    if disease:
        query = query.filter(Diagnosis.disease_name == disease)

    rows = (
        query.group_by(Diagnosis.latitude, Diagnosis.longitude, Diagnosis.disease_name)
        .all()
    )

    return [
        {
            "lat": r.latitude,
            "lng": r.longitude,
            "disease": r.disease_name,
            "count": r.count,
        }
        for r in rows
    ]


@router.get("/outbreaks")
async def get_outbreaks(
    active_only: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    query = db.query(OutbreakAlert)
    if active_only:
        query = query.filter(OutbreakAlert.is_active == True)
    alerts = query.order_by(OutbreakAlert.created_at.desc()).limit(50).all()

    return [
        {
            "id": str(a.id),
            "disease_name": a.disease_name,
            "alert_type": a.alert_type,
            "severity": a.severity.value,
            "description": a.description,
            "case_count": a.case_count,
            "region": a.region,
            "latitude": a.latitude,
            "longitude": a.longitude,
            "is_active": a.is_active,
            "created_at": a.created_at.isoformat(),
            "metadata": a.metadata_json,
        }
        for a in alerts
    ]


@router.patch("/outbreaks/{alert_id}/resolve")
async def resolve_outbreak(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    alert = db.query(OutbreakAlert).filter(OutbreakAlert.id == alert_id).first()
    if not alert:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.is_active = False
    alert.resolved_at = datetime.utcnow()
    db.commit()
    return {"message": "Alert resolved"}


@router.get("/recovery-rate")
async def get_recovery_rate(
    days: int = Query(30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
):
    since = datetime.utcnow() - timedelta(days=days)
    total = db.query(func.count(Diagnosis.id)).filter(Diagnosis.diagnosed_at >= since).scalar() or 1
    recovered = db.query(func.count(Diagnosis.id)).filter(
        Diagnosis.diagnosed_at >= since,
        Diagnosis.status == DiagnosisStatus.RECOVERED,
    ).scalar()

    return {
        "total": total,
        "recovered": recovered,
        "rate": round((recovered / total) * 100, 1),
        "period_days": days,
    }
