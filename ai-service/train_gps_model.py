from math import radians, sin, cos, sqrt, atan2
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.metrics import precision_score, recall_score, f1_score

KEDAI_LAT = 0.133718
KEDAI_LNG = 117.475282

def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    dlat, dlng = radians(lat2 - lat1), radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return r * 2 * atan2(sqrt(a), sqrt(1 - a))

# 1. Baca data contoh dari tim FS & hitung fitur GPS
csv_path = Path(__file__).resolve().parent.parent / "docs" / "data_contoh" / "presensi.csv"
df = pd.read_csv(csv_path)
df["check_in_dt"] = pd.to_datetime(df["check_in_at"])
df = df.sort_values(["employee_name", "check_in_dt"]).reset_index(drop=True)

rows = []
prev_by_emp = {}
for _, r in df.iterrows():
    emp = r["employee_name"]
    lat, lng, acc = float(r["in_lat"]), float(r["in_lng"]), float(r["in_accuracy_m"])
    dist_kedai = haversine_m(KEDAI_LAT, KEDAI_LNG, lat, lng)

    prev = prev_by_emp.get(emp)
    if prev:
        dist_prev_km = haversine_m(prev["lat"], prev["lng"], lat, lng) / 1000.0
        hours = max((r["check_in_dt"] - prev["dt"]).total_seconds() / 3600.0, 1e-4)
        speed_kmh = dist_prev_km / hours
        same_coord = 1 if (round(lat, 6) == round(prev["lat"], 6) and round(lng, 6) == round(prev["lng"], 6)) else 0
    else:
        dist_prev_km, speed_kmh, same_coord = 0.0, 0.0, 0

    prev_by_emp[emp] = {"lat": lat, "lng": lng, "dt": r["check_in_dt"]}
    # Label anomali GPS: akurasi > 100m atau jarak dari kedai > 150m (termasuk 5 baris luar Bontang)
    is_gps_anom = 1 if (acc > 100 or dist_kedai > 150) else 0
    rows.append({
        "in_accuracy_m": acc,
        "distance_from_kedai_m": dist_kedai,
        "distance_from_prev_km": dist_prev_km,
        "speed_kmh": min(speed_kmh, 2000.0),
        "is_exact_same_coord": same_coord,
        "label": is_gps_anom,
    })

# 2. Tambah 60 contoh sintetis pola Fake GPS (IMPOSSIBLE_SPEED, STATIC_FAKE_GPS, OUTSIDE_GEOFENCE)
rng = np.random.default_rng(42)
for _ in range(20):  # IMPOSSIBLE_SPEED
    dist_km = rng.uniform(15, 250)
    rows.append({"in_accuracy_m": rng.uniform(5, 30), "distance_from_kedai_m": rng.uniform(5, 80),
                 "distance_from_prev_km": dist_km, "speed_kmh": dist_km / rng.uniform(0.05, 0.25),
                 "is_exact_same_coord": 0, "label": 1})
for _ in range(20):  # STATIC_FAKE_GPS (koordinat persis sama + akurasi konstan)
    rows.append({"in_accuracy_m": float(rng.choice([1.0, 5.0])), "distance_from_kedai_m": rng.uniform(5, 40),
                 "distance_from_prev_km": 0.0, "speed_kmh": 0.0,
                 "is_exact_same_coord": 1, "label": 1})
for _ in range(20):  # OUTSIDE_GEOFENCE
    rows.append({"in_accuracy_m": rng.uniform(8, 35), "distance_from_kedai_m": rng.uniform(200, 5000),
                 "distance_from_prev_km": rng.uniform(0.2, 5.0), "speed_kmh": rng.uniform(5, 40),
                 "is_exact_same_coord": 0, "label": 1})

data = pd.DataFrame(rows)
features = ["in_accuracy_m", "distance_from_kedai_m", "distance_from_prev_km", "speed_kmh", "is_exact_same_coord"]
X, y = data[features], data["label"]

print(f"Total dataset GPS: {len(data)} baris (Wajar={sum(y==0)}, Anomali GPS={sum(y==1)})\n")

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
models = {
    "LogisticRegression (balanced)": make_pipeline(StandardScaler(), LogisticRegression(class_weight="balanced", random_state=42)),
    "RandomForest (balanced)": RandomForestClassifier(n_estimators=100, class_weight="balanced", random_state=42),
    "IsolationForest (unsupervised)": make_pipeline(StandardScaler(), IsolationForest(contamination=0.2, random_state=42)),
}

results, best_name, best_f1, best_model = [], None, -1.0, None
for name, m in models.items():
    if "IsolationForest" in name:
        m.fit(X_train)
        pred = (m.predict(X_test) == -1).astype(int)
    else:
        m.fit(X_train, y_train)
        pred = m.predict(X_test)

    p, r, f1 = precision_score(y_test, pred, zero_division=0), recall_score(y_test, pred, zero_division=0), f1_score(y_test, pred, zero_division=0)
    results.append({"Model": name, "Precision": round(p, 3), "Recall": round(r, 3), "F1": round(f1, 3)})
    if f1 > best_f1:
        best_f1, best_name, best_model = f1, name, m

print(pd.DataFrame(results).to_string(index=False))
out = Path(__file__).resolve().parent / "model_gps.joblib"
joblib.dump({"model_name": best_name, "model": best_model, "features": features, "kedai_lat": KEDAI_LAT, "kedai_lng": KEDAI_LNG}, out)
print(f"\nModel terbaik ({best_name}) disimpan ke: {out}")