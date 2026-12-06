# Presensi Online & Potongan Gaji — Kedai Hitam Putih

Prototype capstone **Asah 2026** (tim **A26-CS275**, Dicoding × GoTo). Karyawan presensi dan mengajukan izin/sakit/kasbon dari ponsel; owner mengonfirmasi; sistem menghitung potongan sesuai aturan kedai dan menampilkan slip gaji.

> ⚠️ **Prototype untuk demonstrasi dan validasi, bukan untuk operasional kedai.** Seluruh data adalah **DATA CONTOH** buatan tim (nama fiktif). Target efisiensi owner (1–2 jam → 10–20 menit/bulan) adalah **target**, belum terbukti.

## Fitur (alur utama)
Login berperan → presensi masuk/keluar (WITA, terdeteksi telat per shift, ganda ditolak) → pengajuan izin/sakit/kasbon → konfirmasi owner → potongan otomatis (toleransi 20 mnt, Rp5.000/10 mnt, +Rp25.000 izin ditolak, kasbon) → ringkasan gaji & slip cetak. Tambahan tim: penandaan presensi mencurigakan (heuristik), chatbot panduan (Gemini + FAQ cadangan), ekspor CSV untuk dasbor Streamlit.

## Struktur
```
backend/    Express + PostgreSQL (CommonJS), Joi, JWT, Jest/Supertest
frontend/   React + Vite + Tailwind + Axios, Vitest
docs/       PANDUAN, ASUMSI, DESAIN, PLAN, API, kamus_data, TEST_LOG, CHECKLIST_MAPPING, mockup/, data_contoh/
```

## Struktur backend
`routes` (URL & middleware) → `controllers` (HTTP) → `services` (logika bisnis) → `db`. Aturan lengkap dan konvensi: `CONTRIBUTING.md`.

## Arsitektur
```
Browser (React + Vite + Tailwind, Axios)
   │  HTTPS /api/v1  (JWT, JSON)
   ▼
Express API ── Joi (validasi) ── mesin potongan (fungsi murni) ──► PostgreSQL (Neon)
   │                                                               ▲ presensi, pengajuan, aturan,
   ├──► Layanan AI penandaan (FastAPI tim AE | stub lokal)         │ snapshot gaji, riwayat chatbot, audit
   ├──► Gemini (chatbot; kunci hanya di server; FAQ cadangan)
   └──► CSV /reports/*.csv ──► Dasbor Streamlit (tim DS), dibuka dari menu Dasbor
```

## Sumber data
Data contoh dibuat tim (5 karyawan fiktif, 3 bulan, PRNG tetap) oleh `backend/seed/data.js`; cara pembuatan dan keterbatasan ada di `docs/kamus_data.md`. Tidak memuat data pribadi atau gaji asli.

## Endpoint ringkas
Auth, karyawan, shift & jadwal, presensi (+koreksi owner lewat Detail karyawan), jadwal massal, batas kasbon otomatis, pengajuan, aturan, gaji (+kunci bulan), ekspor CSV, chatbot, health — tabel lengkap di `docs/API.md` dan Swagger `/api/docs`.

## Mendapatkan akun demo
Akun dibuat oleh `npm run seed`: `owner`, `raka`, `sari`, `dimas`, `nia`, `bayu`. Kata sandi semuanya = nilai `DEMO_PASSWORD` di `backend/.env` (tidak ada di repo).

## Menjalankan lokal
Prasyarat: Node ≥ 20, PostgreSQL 14+ (atau Docker).
```bash
cp backend/.env.example backend/.env      # isi DATABASE_URL, JWT_SECRET, DEMO_PASSWORD
cp frontend/.env.example frontend/.env
npm install
npm run migrate && npm run seed           # skema + DATA CONTOH (menimpa isi tabel)
npm run dev                               # API :4000 (docs: /api/docs), web :5173
```
Akun demo: `owner`, `raka`, `sari`, `dimas`, `nia`, `bayu` — kata sandi = `DEMO_PASSWORD` yang kamu isi.
Dengan Docker: `cp .env.example .env` (isi `JWT_SECRET`, `DEMO_PASSWORD`) lalu `docker compose up --build` → web `http://localhost:8080`.

## Skenario emas (cek angka)
Raka, bulan lalu: gaji harian Rp120.000 × 25 hari terjadwal = Rp3.000.000, telat 25 mnt (Rp5.000) + telat 45 mnt (Rp15.000) + 1 izin ditolak (Rp120.000 + Rp25.000) + kasbon Rp200.000 → total potongan **Rp365.000**, gaji bersih **Rp2.635.000**. Diuji otomatis pada mesin dan pada data seed.

## Variabel lingkungan
Lihat `backend/.env.example`. Rahasia (`JWT_SECRET`, `DEMO_PASSWORD`, `GEMINI_API_KEY`, `DATABASE_URL`) hanya di server; tidak ada di repo. `AI_MODE=stub|remote` memilih penandaan lokal atau layanan FastAPI tim AE (kontrak di `docs/API.md`).

## Deploy (free tier)
Neon (database) → Render (`render.yaml`, server) → Netlify/Cloudflare Pages (`frontend/netlify.toml`; set `VITE_API_BASE_URL`, `VITE_DASHBOARD_URL`) → Streamlit Community Cloud (dasbor tim DS). Layanan gratis dapat tidur: aplikasi menampilkan layar "Menyiapkan server…". Setelah deploy, jalankan `npm run seed` sekali (`SEED_CONFIRM=yes` di produksi).

## Perintah
`npm test` · `npm run lint` · `npm run build` · `npm run export:csv` (CSV ke `docs/data_contoh/`) · Swagger `/api/docs`.

## Batasan
Tanpa lembur, cicilan kasbon, aplikasi native, mode offline, integrasi POS/presensi berbayar, transfer gaji. Penandaan AI **heuristik**, bukan deteksi fake GPS pasti. Nilai aturan berlabel asumsi menunggu konfirmasi owner (`docs/ASUMSI.md`). Status verifikasi yang jujur ada di `docs/TEST_LOG.md`.

## Layanan AI & Pemodelan (Path AE)

### Permasalahan yang Diselesaikan
1. **Penandaan Anomali GPS & Indikasi Fake GPS (Heuristik):** Mendeteksi pola lokasi yang tidak wajar saat presensi masuk (akurasi GPS terlalu buruk atau terlalu konstan, lokasi di luar radius kedai, perpindahan koordinat terlalu cepat, dan koordinat identik berulang) sebagai peringatan awal bagi owner. Penandaan ini bersifat **heuristik** untuk membantu tinjauan owner, bukan deteksi *fake GPS* mutlak.
2. **Chatbot Panduan Aplikasi:** Menjawab pertanyaan karyawan dan owner seputar cara penggunaan aplikasi berdasarkan `docs/PANDUAN.md`, serta menolak pertanyaan di luar konteks usaha dengan sopan.

### Sumber Data, API, & Library
* **Dataset:** 235 baris data contoh dari `docs/data_contoh/presensi.csv` (5 karyawan, 3 bulan; pusat kedai di `(0.133718, 117.475282)`) digabung dengan 60 baris data sintetis berlabel pola *fake GPS* (`IMPOSSIBLE_SPEED`, `STATIC_FAKE_GPS`, `OUTSIDE_GEOFENCE`), total **295 baris** (`227` wajar, `68` anomali GPS).
* **Library & Framework:** `fastapi`, `uvicorn`, `pydantic`, `scikit-learn`, `pandas`, `numpy`, `joblib`, `matplotlib`.
* **API Generatif:** Google Gemini API (*free tier*), diakses melalui backend Express (`backend/src/services/chatbotService.js`) dengan cadangan FAQ statis.

### Preprocessing & Penanganan Ketidakseimbangan Data
* **Ekstraksi Fitur GPS (`5 fitur`):** `in_accuracy_m`, `distance_from_kedai_m` (jarak Haversine ke titik kedai), `distance_from_prev_km`, `speed_kmh` (kecepatan perpindahan antar-presensi), dan `is_exact_same_coord` (penanda koordinat persis sama hingga 6 desimal).
* **Pembagian Data & Penanganan Kelas:** Data dibagi **75% latih : 25% uji** dengan `stratify=y` untuk mencegah kebocoran data. Ketidakseimbangan kelas ditangani menggunakan parameter `class_weight="balanced"` dan penskalaan fitur `StandardScaler` pada *pipeline* model linear/unsupervised.

### Perbandingan Model Deteksi Anomali GPS (Data Uji)
| Model / Konfigurasi | Precision | Recall | F1-Score | Catatan |
| :--- | :---: | :---: | :---: | :--- |
| **RandomForest (`class_weight="balanced"`)** | **0.895** | **1.000** | **0.944** | **Dipilih — F1 tertinggi, menangkap 100% anomali pada data uji** |
| LogisticRegression (`class_weight="balanced"`) | 1.000 | 0.765 | 0.867 | Akurat di kasus ekstrem, namun kurang menangkap pola non-linear |
| IsolationForest (`contamination=0.2`) | 0.867 | 0.765 | 0.812 | *Unsupervised* pembanding tanpa label |

**Alasan pemilihan model terbaik:** `RandomForest (balanced)` dipilih untuk `ai-service/model_gps.joblib` karena pola anomali GPS bersifat non-linear (akurasi dapat mencurigakan baik saat terlalu besar `> 100 m` maupun saat terlalu kecil/konstan `<= 1 m`, ditambah kombinasi jarak kedai dan kecepatan perpindahan), sehingga menghasilkan Recall `1.000` dan F1-Score tertinggi `0.944`.

### Visualisasi Analisis Model
[ai-service/charts/1_distribusi_kelas_gps.png]
[ai-service/charts/2_perbandingan_model_gps.png]
[ai-service/charts/3_confusion_matrix_gps.png]

### Menjalankan Layanan AI (FastAPI) Secara Lokal
```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000