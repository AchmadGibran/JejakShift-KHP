"""
Router FastAPI Mandiri untuk Verifikasi Wajah (Face Recognition v2)
Tim A26-CS275 — Kedai Hitam Putih (JejakShift-KHP)

Catatan:
- Mendukung otomatis preprocessing model_face.joblib:
  * "clahe_hog_64x64_v2" (notebook v2 terbaru: CLAHE + margin 5% + HOG)
  * fallback otomatis ke equalizeHist untuk model v1 lama.
"""

import base64
from pathlib import Path

import cv2
import joblib
import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/v1/attendance", tags=["Face Verification"])
MODEL_PATH = Path(__file__).resolve().parent / "model_face.joblib"

FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)
CLAHE = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
HOG = cv2.HOGDescriptor(
    _winSize=(64, 64),
    _blockSize=(16, 16),
    _blockStride=(8, 8),
    _cellSize=(8, 8),
    _nbins=9,
)

_face_artifact = None


def get_face_artifact():
    global _face_artifact
    if _face_artifact is None:
        if not MODEL_PATH.exists():
            raise HTTPException(
                status_code=503,
                detail="Model face recognition (model_face.joblib) belum ada di folder ai-service/.",
            )
        _face_artifact = joblib.load(MODEL_PATH)
    return _face_artifact


def extract_face_features(bgr_image: np.ndarray, use_clahe_v2: bool = True) -> tuple[np.ndarray, bool]:
    """Deteksi wajah multi-pass, crop (dengan margin 5% untuk v2), resize 64x64, CLAHE/equalizeHist, lalu HOG."""
    gray = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2GRAY)
    faces = FACE_CASCADE.detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(45, 45)
    )
    if len(faces) == 0:
        faces = FACE_CASCADE.detectMultiScale(
            gray, scaleFactor=1.05, minNeighbors=3, minSize=(35, 35)
        )
    if len(faces) == 0:
        return None, False

    x, y, w, h = max(faces, key=lambda b: b[2] * b[3])
    if use_clahe_v2:
        pad = int(0.05 * max(w, h))
        x1, y1 = max(0, x - pad), max(0, y - pad)
        x2, y2 = min(gray.shape[1], x + w + pad), min(gray.shape[0], y + h + pad)
        roi = gray[y1:y2, x1:x2]
        resized = cv2.resize(roi, (64, 64))
        enhanced = CLAHE.apply(resized)
    else:
        roi = gray[y : y + h, x : x + w]
        resized = cv2.resize(roi, (64, 64))
        enhanced = cv2.equalizeHist(resized)

    return HOG.compute(enhanced).flatten(), True


class FaceVerifyRequest(BaseModel):
    attendanceId: str = Field(..., example="att-001")
    expectedEmployeeId: str = Field(..., example="apridho")
    imageBase64: str = Field(
        ...,
        description="Foto selfie Base64 (boleh dengan prefix data:image/jpeg;base64,...)",
    )


class FaceVerifyResponse(BaseModel):
    attendanceId: str
    expectedEmployeeId: str
    predictedEmployeeId: str
    isMatch: bool
    confidence: float
    threshold: float
    reason: str
    modelVersion: str


def decode_base64_image(data: str) -> np.ndarray:
    if "," in data:
        data = data.split(",", 1)[1]
    try:
        raw_bytes = base64.b64decode(data)
        np_arr = np.frombuffer(raw_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Gambar tidak dapat didekode.")
        return img
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Format gambar tidak valid: {exc}")


@router.post("/face-verify", response_model=FaceVerifyResponse)
def verify_face(payload: FaceVerifyRequest):
    artifact = get_face_artifact()
    model = artifact["model"]
    le = artifact["label_encoder"]
    threshold = float(artifact.get("threshold", 0.60))
    model_name = artifact.get("model_name", "custom-face")
    use_clahe_v2 = artifact.get("preprocessing") == "clahe_hog_64x64_v2"

    img = decode_base64_image(payload.imageBase64)
    features, detected = extract_face_features(img, use_clahe_v2=use_clahe_v2)
    if not detected or features is None:
        return FaceVerifyResponse(
            attendanceId=payload.attendanceId,
            expectedEmployeeId=payload.expectedEmployeeId,
            predictedEmployeeId="-",
            isMatch=False,
            confidence=0.0,
            threshold=threshold,
            reason="NO_FACE_DETECTED",
            modelVersion=f"face-{model_name}-v2" if use_clahe_v2 else f"face-{model_name}-v1",
        )

    probs = model.predict_proba(features.reshape(1, -1))[0]
    best_idx = int(np.argmax(probs))
    confidence = float(probs[best_idx])
    predicted_id = str(le.inverse_transform([best_idx])[0])

    is_known = predicted_id.lower() != "unknown"
    is_same_employee = predicted_id == payload.expectedEmployeeId
    is_confident = confidence >= threshold
    is_match = is_known and is_same_employee and is_confident

    if is_match:
        reason = "FACE_MATCHED"
    elif not is_known:
        reason = "UNKNOWN_FACE"
    elif not is_confident:
        reason = "LOW_CONFIDENCE"
    else:
        reason = "EMPLOYEE_MISMATCH"

    return FaceVerifyResponse(
        attendanceId=payload.attendanceId,
        expectedEmployeeId=payload.expectedEmployeeId,
        predictedEmployeeId=predicted_id,
        isMatch=is_match,
        confidence=round(confidence, 4),
        threshold=threshold,
        reason=reason,
        modelVersion=f"face-{model_name}-v2" if use_clahe_v2 else f"face-{model_name}-v1",
    )