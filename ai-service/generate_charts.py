from math import radians, sin, cos, sqrt, atan2
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.metrics import precision_score, recall_score, f1_score, confusion_matrix, ConfusionMatrixDisplay

KEDAI_LAT, KEDAI_LNG = 0.133718, 117.475282

def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    dlat, dlng = radians(lat2 - lat1), radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return r * 2 * atan2(sqrt(a), sqrt(1 - a))

out_dir = Path(__file__).resolve().parent / "charts"
out_dir.mkdir(exist_ok=True)

csv_path = Path(__file__).resolve().parent.parent / "docs" / "data_contoh" / "presensi.csv"
df = pd.read_csv(csv_path)
df["check_in_dt"] = pd.to_datetime(df["check_in_at"])
df = df.sort_values(["employee_name", "check_in_dt"]).reset_index(drop=True)

rows, prev_by_emp = [], {}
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
    rows.append({
        "in_accuracy_m": acc, "distance_from_kedai_m": dist_kedai,
        "distance_from_prev_km": dist_prev_km, "speed_kmh": min(speed_kmh, 2000.0),
        "is_exact_same_coord": same_coord, "label": 1 if (acc > 100 or dist_kedai > 150) else 0,
    })

rng = np.random.default_rng(42)
for _ in range(20):
    dist_km = rng.uniform(15, 250)
    rows.append({"in_accuracy_m": rng.uniform(5, 30), "distance_from_kedai_m": rng.uniform(5, 80),
                 "distance_from_prev_km": dist_km, "speed_kmh": dist_km / rng.uniform(0.05, 0.25),
                 "is_exact_same_coord": 0, "label": 1})
for _ in range(20):
    rows.append({"in_accuracy_m": float(rng.choice([1.0, 5.0])), "distance_from_kedai_m": rng.uniform(5, 40),
                 "distance_from_prev_km": 0.0, "speed_kmh": 0.0, "is_exact_same_coord": 1, "label": 1})
for _ in range(20):
    rows.append({"in_accuracy_m": rng.uniform(8, 35), "distance_from_kedai_m": rng.uniform(200, 5000),
                 "distance_from_prev_km": rng.uniform(0.2, 5.0), "speed_kmh": rng.uniform(5, 40),
                 "is_exact_same_coord": 0, "label": 1})

data = pd.DataFrame(rows)
features = ["in_accuracy_m", "distance_from_kedai_m", "distance_from_prev_km", "speed_kmh", "is_exact_same_coord"]
X, y = data[features], data["label"]

# 1. Grafik Distribusi Kelas
counts = y.value_counts().sort_index()
plt.figure(figsize=(6, 4))
bars = plt.bar(["Wajar (0)", "Anomali GPS (1)"], [counts[0], counts[1]], color=["#2563EB", "#DC2626"])
plt.title("Distribusi Kelas Dataset Deteksi GPS (n = 295)")
plt.ylabel("Jumlah Baris")
for b in bars:
    plt.text(b.get_x() + b.get_width()/2, b.get_height() + 4, str(int(b.get_height())), ha="center")
plt.tight_layout()
plt.savefig(out_dir / "1_distribusi_kelas_gps.png", dpi=150)
plt.close()

# 2. Latih & Bandingkan 3 Model
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
models = {
    "LogisticRegression": make_pipeline(StandardScaler(), LogisticRegression(class_weight="balanced", random_state=42)),
    "RandomForest": RandomForestClassifier(n_estimators=100, class_weight="balanced", random_state=42),
    "IsolationForest": make_pipeline(StandardScaler(), IsolationForest(contamination=0.2, random_state=42)),
}

names, precs, recs, f1s = [], [], [], []
best_pred = None
for name, m in models.items():
    if name == "IsolationForest":
        m.fit(X_train)
        pred = (m.predict(X_test) == -1).astype(int)
    else:
        m.fit(X_train, y_train)
        pred = m.predict(X_test)
    if name == "RandomForest":
        best_pred = pred
    names.append(name)
    precs.append(precision_score(y_test, pred, zero_division=0))
    recs.append(recall_score(y_test, pred, zero_division=0))
    f1s.append(f1_score(y_test, pred, zero_division=0))

x = range(len(names))
w = 0.25
plt.figure(figsize=(7, 4.5))
plt.bar([i - w for i in x], precs, width=w, label="Precision", color="#1D4ED8")
plt.bar(x, recs, width=w, label="Recall", color="#0F766E")
plt.bar([i + w for i in x], f1s, width=w, label="F1-Score", color="#D97706")
plt.xticks(list(x), names)
plt.ylim(0, 1.15)
plt.title("Perbandingan 3 Model Deteksi Anomali GPS (Data Uji)")
plt.ylabel("Skor")
plt.legend()
plt.tight_layout()
plt.savefig(out_dir / "2_perbandingan_model_gps.png", dpi=150)
plt.close()

# 3. Confusion Matrix Model Terbaik (RandomForest)
cm = confusion_matrix(y_test, best_pred)
ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=["Wajar", "Anomali GPS"]).plot(cmap="Blues")
plt.title("Confusion Matrix — RandomForest (balanced)")
plt.tight_layout()
plt.savefig(out_dir / "3_confusion_matrix_gps.png", dpi=150)
plt.close()

print("3 grafik GPS berhasil disimpan ke folder:", out_dir)