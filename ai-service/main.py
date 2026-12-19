from datetime import datetime
from math import radians, sin, cos, sqrt, atan2
from pathlib import Path
from typing import Optional
import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel
from face_verify_router import router as face_router

app = FastAPI(title="AI Deteksi Anomali GPS Presensi - Kedai Hitam Putih")

app.include_router(face_router)

bundle = joblib.load(Path(__file__).resolve().parent / "model_gps.joblib")
ml_model, ml_features, ml_name = bundle["model"], bundle["features"], bundle["model_name"]
KEDAI_LAT, KEDAI_LNG = bundle["kedai_lat"], bundle["kedai_lng"]

class PreviousCheckIn(BaseModel):
    checkInAt: datetime
    lat: Optional[float] = None
    lng: Optional[float] = None

class Geofence(BaseModel):
    """Pengaturan radius kedai dari aplikasi (menu Pengaturan Aturan)."""
    enabled: bool = True
    lat: Optional[float] = None
    lng: Optional[float] = None
    radiusM: Optional[float] = None

class AttendanceRequest(BaseModel):
    attendanceId: str
    employeeId: str
    checkInAt: datetime
    shiftStart: datetime
    lateMinutes: Optional[float] = 0
    lat: Optional[float] = None
    lng: Optional[float] = None
    accuracyM: Optional[float] = None
    previous: Optional[PreviousCheckIn] = None
    # Dikirim backend. Bila kosong, dipakai titik kedai bawaan model dan radius 150 m.
    geofence: Optional[Geofence] = None

def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    dlat, dlng = radians(lat2 - lat1), radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return r * 2 * atan2(sqrt(a), sqrt(1 - a))

@app.get("/health")
def health():
    return {"status": "ok", "model": ml_name}

@app.post("/v1/attendance/anomaly")
def detect_anomaly(req: AttendanceRequest):
    acc = req.accuracyM if req.accuracyM is not None else 20.0

    # Radius kedai mengikuti pengaturan owner. Bila owner mematikan geofence, jarak ke kedai
    # tidak dinilai (dianggap 0) agar presensi tidak ditandai hanya karena lokasinya jauh.
    gf = req.geofence
    check_radius = gf.enabled if gf else True
    center_lat = gf.lat if gf and gf.lat is not None else KEDAI_LAT
    center_lng = gf.lng if gf and gf.lng is not None else KEDAI_LNG
    radius_m = gf.radiusM if gf and gf.radiusM else 150.0
    has_coord = req.lat is not None and req.lng is not None
    dist_kedai_m = haversine_m(center_lat, center_lng, req.lat, req.lng) if (check_radius and has_coord) else 0.0

    dist_prev_km, speed_kmh, same_coord = 0.0, 0.0, 0
    if req.previous and req.lat is not None and req.lng is not None and req.previous.lat is not None and req.previous.lng is not None:
        dist_prev_km = haversine_m(req.previous.lat, req.previous.lng, req.lat, req.lng) / 1000.0
        hours = max((req.checkInAt - req.previous.checkInAt).total_seconds() / 3600.0, 1e-4)
        speed_kmh = min(dist_prev_km / hours, 2000.0)
        if round(req.lat, 6) == round(req.previous.lat, 6) and round(req.lng, 6) == round(req.previous.lng, 6):
            same_coord = 1

    row = pd.DataFrame([{
        "in_accuracy_m": acc,
        "distance_from_kedai_m": dist_kedai_m,
        "distance_from_prev_km": dist_prev_km,
        "speed_kmh": speed_kmh,
        "is_exact_same_coord": same_coord,
    }])[ml_features]

    ml_pred = int(ml_model.predict(row)[0])
    ml_prob = float(ml_model.predict_proba(row)[0][1]) if hasattr(ml_model, "predict_proba") else float(ml_pred)

    reasons = []
    if req.accuracyM is not None and req.accuracyM > 100:
        reasons.append("LOW_ACCURACY")
    if dist_kedai_m > radius_m:
        reasons.append("OUTSIDE_GEOFENCE")
    if dist_prev_km > 0.5 and speed_kmh > 120:
        reasons.append("IMPOSSIBLE_SPEED")
    if same_coord == 1 or (req.accuracyM is not None and req.accuracyM <= 1.0):
        reasons.append("STATIC_FAKE_GPS")
    if ml_pred == 1 and not reasons:
        reasons.append("ML_GPS_ANOMALY")

    is_suspicious = (ml_pred == 1) or (len(reasons) > 0)
    score = min(0.99, round(max(ml_prob, len(reasons) * 0.45), 2))
    return {
        "attendanceId": req.attendanceId,
        "isSuspicious": is_suspicious,
        "score": score,
        "reasons": reasons,
        "modelVersion": f"gps-{ml_name}"
    }