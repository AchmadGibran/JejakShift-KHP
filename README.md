# JejakShift KHP — Presensi & Gaji Kedai Hitam Putih

Capstone **Asah 2026** (tim **A26-CS275**, Dicoding × GoTo). Karyawan presensi dengan GPS dan mengajukan izin/sakit/kasbon dari ponsel; owner memutuskan pengajuan, mengatur jadwal, dan mendapat hitungan gaji serta slip otomatis sesuai aturan kedai.

## Masalah yang diselesaikan
Owner Kedai Hitam Putih (Bontang) mencatat kehadiran, izin, kasbon, dan potongan gaji secara manual setiap bulan (1–2 jam, rawan salah hitung dan sulit dibuktikan ke karyawan). Aplikasi ini menjadikan semua catatan itu satu sumber data yang bisa dicek kedua pihak. Target: rekap gaji bulanan 10–20 menit.

## Fitur utama
- **Presensi** masuk/keluar dengan lokasi GPS wajib, deteksi telat per shift, penanda presensi janggal (akurasi, kecepatan, radius kedai).
- **Pengajuan** izin, sakit, kasbon (batas kasbon otomatis) dan **konfirmasi** owner.
- **Gaji otomatis**: denda telat, alpa, izin/sakit, kasbon; slip yang bisa dicetak; kunci gaji bulanan.
- Owner: rincian harian per karyawan dengan koreksi beralasan, jadwal massal, pengaturan aturan + peta radius.
- Tambahan: chatbot panduan (Gemini, FAQ cadangan), ekspor CSV untuk dasbor tim Data Science, mode gelap.

Aturan lengkap (disetujui owner): [`docs/ATURAN.md`](docs/ATURAN.md). Cara pakai: [`docs/PANDUAN.md`](docs/PANDUAN.md).

## Arsitektur
```
Browser (React + Vite + Tailwind + Axios)
   │  HTTPS, /api/v1 (cookie sesi httpOnly)
   ▼
Express API ── Joi ── services (mesin gaji = fungsi murni) ──► PostgreSQL (Supabase)
   ├──► Layanan AI penandaan presensi (FastAPI tim AE | stub lokal)
   ├──► Gemini (chatbot; kunci hanya di server; FAQ cadangan)
   └──► CSV /reports/*.csv ──► Dasbor Streamlit tim DS
```

```
backend/   Express (CommonJS): routes → controllers → services → db; migrations/, seed/, tests/
frontend/  React + Vite: pages/ (employee, owner), components/, lib/, content/
docs/      ATURAN, ANALISIS, DEPLOY, PANDUAN, API, DESAIN, kamus_data, TEST_LOG, CHECKLIST_MAPPING, ...
scripts/   sync-guide.js (menyalin docs/PANDUAN.md ke frontend & backend)
```
Konvensi kode: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Menjalankan lokal
Prasyarat: Node ≥ 20 dan PostgreSQL 14+ (atau Docker).
```bash
cp backend/.env.example backend/.env      # isi DATABASE_URL, JWT_SECRET, DEMO_PASSWORD
cp frontend/.env.example frontend/.env
npm install
npm run migrate && npm run seed           # skema + DATA CONTOH (menimpa isi tabel)
npm run dev                               # web http://localhost:5173 (API :4000 lewat proxy, Swagger :4000/api/docs)
```
Akun demo: `owner`, `raka`, `sari`, `dimas`, `nia`, `bayu`; kata sandi = `DEMO_PASSWORD` yang kamu isi.

Dengan Docker: `cp .env.example .env` (isi `JWT_SECRET`, `DEMO_PASSWORD`) lalu `docker compose up --build` → `http://localhost:8080`.

Ingin memakai Supabase dari lokal? Cukup ganti `DATABASE_URL` di `backend/.env` dan isi `DATABASE_CA_CERT` (lihat `docs/DEPLOY.md` §1).

## Deploy
Supabase (database) + Vercel (frontend & backend sebagai dua proyek). Langkah lengkap dan checklist uji: [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Skenario emas (cek angka)
Raka, bulan lalu: gaji harian Rp120.000 × 25 hari terjadwal = Rp3.000.000; telat 25 mnt (Rp5.000) + telat 45 mnt (Rp15.000) + 1 izin ditolak (Rp120.000 + Rp25.000) + kasbon Rp200.000 → potongan **Rp365.000**, gaji bersih **Rp2.635.000**. Diuji otomatis pada mesin dan data seed.

## Sumber data
DATA CONTOH dibuat tim (5 karyawan fiktif, 3 bulan, PRNG tetap) oleh `backend/seed/data.js`; cara pembuatan dan keterbatasannya di `docs/kamus_data.md`. Tidak memuat data pribadi atau gaji asli.

## Perintah
`npm test` · `npm run lint` · `npm run format` · `npm run build` · `npm run migrate` · `npm run seed` · `npm run export:csv` · `npm run sync:guide` (setelah mengubah `docs/PANDUAN.md`)

## Batasan
Belum ada lembur, cicilan kasbon, aplikasi native, mode offline, integrasi POS, atau transfer gaji. Penandaan presensi bersifat heuristik, bukan deteksi fake GPS pasti. Catatan risiko dan saran jangka panjang: [`docs/ANALISIS.md`](docs/ANALISIS.md). Perubahan terhadap Project Plan: [`docs/PERUBAHAN_DARI_PROJECT_PLAN.md`](docs/PERUBAHAN_DARI_PROJECT_PLAN.md).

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

---

## Dasbor & Rekomendasi Shift

Dasbor interaktif berbasis **Streamlit** untuk membantu owner Kedai Hitam Putih memantau performa kehadiran, rekap gaji, serta menghasilkan rekomendasi jadwal *shift* bulanan berdasarkan data historis.

- **Tautan Dashboard:** https://dasbor-khp.streamlit.app/
- **Mode Tema:**`?theme=light` atau `?theme=dark` pada URL

### Fitur Utama
- **Filter Dinamis & Ringkasan KPI:** Menyaring data operasional berdasarkan Periode Bulan, Nama Karyawan, dan Jenis Shift untuk menampilkan metrik dan visualisasi gafik.
- **Rekomendasi Jadwal Shift:** Menyusun jadwal bulanan berdasarkan histori ketepatan jam masuk (3 bulan terbaru) dengan filter Bulan/Tahun Target, jumlah personel per *shift* (Pagi/Malam), hari tutup rutin kedai, serta tanggal merah/libur khusus.
- **Ekspor & Penerapan Jadwal:** Menampilkan tabel jadwal *shift* (`P`, `M`, libur `—`) per karyawan yang dapat diunduh dalam format CSV atau diterapkan langsung ke aplikasi.

### Struktur `dashboard/`
- `app.py`: Aplikasi utama Streamlit (visualisasi dan rekomendasi)
- `api_client.py`: Klien HTTP menarik data live dari API backend
- `requirements.txt`: Dependensi Python
- `.streamlit/secrets.toml.example`: Template kredensial API (tanpa password asli)

### Cara Menjalankan Dasbor Secara Lokal
```bash
cd dashboard
pip install -r requirements.txt
cp .streamlit/secrets.toml.example .streamlit/secrets.toml   # isi URL API, username, dan password owner
streamlit run app.py
