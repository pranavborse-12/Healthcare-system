"""
Outbreak Detection Engine
Implements:
1. Moving Average Spike Detection - 7-day vs 30-day moving average
2. Geo-Cluster Detection - cases within radius and time window
"""
import math
from datetime import datetime, timedelta
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func, and_

from app.models.models import Diagnosis, OutbreakAlert, OutbreakSeverity
from app.core.config import settings


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great-circle distance between two points in km."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def check_moving_average_spike(db: Session, disease_name: str) -> Optional[OutbreakAlert]:
    """
    Rule: If last 7 days cases > 1.8 × avg cases of last 30 days → Flag outbreak
    """
    now = datetime.utcnow()
    day7_ago = now - timedelta(days=7)
    day30_ago = now - timedelta(days=30)

    # Count last 7 days
    recent_count = db.query(func.count(Diagnosis.id)).filter(
        Diagnosis.disease_name == disease_name,
        Diagnosis.diagnosed_at >= day7_ago,
    ).scalar() or 0

    # Count last 30 days (excluding last 7 to get "baseline")
    total_30 = db.query(func.count(Diagnosis.id)).filter(
        Diagnosis.disease_name == disease_name,
        Diagnosis.diagnosed_at >= day30_ago,
        Diagnosis.diagnosed_at < day7_ago,
    ).scalar() or 0

    # Average daily cases in 23 days before last week
    avg_daily = total_30 / 23 if total_30 > 0 else 0
    avg_7day = avg_daily * 7  # expected 7-day count

    multiplier = settings.OUTBREAK_MOVING_AVG_MULTIPLIER

    if avg_7day > 0 and recent_count > multiplier * avg_7day:
        # Check if alert already exists in last 24h
        existing = db.query(OutbreakAlert).filter(
            OutbreakAlert.disease_name == disease_name,
            OutbreakAlert.alert_type == "moving_average",
            OutbreakAlert.is_active == True,
            OutbreakAlert.created_at >= now - timedelta(hours=24),
        ).first()

        if existing:
            return None  # Don't duplicate alerts

        severity = OutbreakSeverity.ALERT
        ratio = recent_count / max(avg_7day, 1)
        if ratio > 3.0:
            severity = OutbreakSeverity.CRITICAL

        alert = OutbreakAlert(
            disease_name=disease_name,
            alert_type="moving_average",
            severity=severity,
            description=(
                f"Spike detected for {disease_name}. "
                f"Last 7 days: {recent_count} cases vs 7-day average: {avg_7day:.1f} cases "
                f"(ratio: {ratio:.2f}x). Threshold: {multiplier}x."
            ),
            case_count=recent_count,
            metadata_json={
                "recent_7d": recent_count,
                "baseline_7d_avg": round(avg_7day, 2),
                "ratio": round(ratio, 2),
                "threshold": multiplier,
            },
        )
        return alert

    return None


def check_geo_cluster(db: Session, disease_name: str, new_lat: float, new_lon: float) -> Optional[OutbreakAlert]:
    """
    Rule: If > 15 cases within 3km radius within 5 days → Flag outbreak
    """
    threshold_cases = settings.OUTBREAK_GEO_CLUSTER_CASES
    radius_km = settings.OUTBREAK_GEO_CLUSTER_RADIUS_KM
    days = settings.OUTBREAK_GEO_CLUSTER_DAYS
    since = datetime.utcnow() - timedelta(days=days)

    # Fetch all cases of this disease in the time window with geo data
    recent_cases = db.query(Diagnosis).filter(
        Diagnosis.disease_name == disease_name,
        Diagnosis.diagnosed_at >= since,
        Diagnosis.latitude.isnot(None),
        Diagnosis.longitude.isnot(None),
    ).all()

    # Find cases within radius
    nearby = [
        c for c in recent_cases
        if haversine_km(new_lat, new_lon, c.latitude, c.longitude) <= radius_km
    ]

    if len(nearby) >= threshold_cases:
        # Check if alert already active for this area
        existing = db.query(OutbreakAlert).filter(
            OutbreakAlert.disease_name == disease_name,
            OutbreakAlert.alert_type == "geo_cluster",
            OutbreakAlert.is_active == True,
            OutbreakAlert.created_at >= datetime.utcnow() - timedelta(hours=12),
        ).first()

        if existing:
            return None

        avg_lat = sum(c.latitude for c in nearby) / len(nearby)
        avg_lon = sum(c.longitude for c in nearby) / len(nearby)

        severity = OutbreakSeverity.ALERT
        if len(nearby) >= threshold_cases * 2:
            severity = OutbreakSeverity.CRITICAL

        alert = OutbreakAlert(
            disease_name=disease_name,
            alert_type="geo_cluster",
            severity=severity,
            description=(
                f"Geographic cluster detected for {disease_name}. "
                f"{len(nearby)} cases within {radius_km}km radius in {days} days. "
                f"Threshold: {threshold_cases} cases."
            ),
            case_count=len(nearby),
            latitude=avg_lat,
            longitude=avg_lon,
            region=f"Lat: {avg_lat:.4f}, Lon: {avg_lon:.4f}",
            metadata_json={
                "cluster_size": len(nearby),
                "radius_km": radius_km,
                "days_window": days,
                "center_lat": avg_lat,
                "center_lon": avg_lon,
            },
        )
        return alert

    return None


def run_outbreak_detection(
    db: Session,
    disease_name: str,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
) -> List[OutbreakAlert]:
    """
    Main entry point. Called after every new diagnosis is saved.
    Returns list of newly created alerts.
    """
    new_alerts = []

    # 1. Moving average spike detection
    ma_alert = check_moving_average_spike(db, disease_name)
    if ma_alert:
        db.add(ma_alert)
        new_alerts.append(ma_alert)

    # 2. Geo-cluster detection (only if geo data provided)
    if latitude is not None and longitude is not None:
        geo_alert = check_geo_cluster(db, disease_name, latitude, longitude)
        if geo_alert:
            db.add(geo_alert)
            new_alerts.append(geo_alert)

    if new_alerts:
        db.commit()
        for alert in new_alerts:
            db.refresh(alert)

    return new_alerts
