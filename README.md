# JejakShift KHP — Presensi & Gaji Kedai Hitam Putih

Capstone **Asah 2026** (tim **A26-CS275**, Dicoding × GoTo). Karyawan presensi dengan GPS dan mengajukan izin/sakit/kasbon dari ponsel; owner memutuskan pengajuan, mengatur jadwal, dan mendapat hitungan gaji serta slip otomatis sesuai aturan kedai.

## Masalah yang diselesaikan
Owner Kedai Hitam Putih (Bontang) mencatat kehadiran, izin, kasbon, dan potongan gaji secara manual setiap bulan (1–2 jam, rawan salah hitung dan sulit dibuktikan ke karyawan). Aplikasi ini menjadikan semua catatan itu satu sumber data yang bisa dicek kedua pihak. Target: rekap gaji bulanan 10–20 menit.

## Fitur utama
- **Presensi** masuk/keluar dengan lokasi GPS wajib, deteksi telat per shift, penanda presensi janggal (akurasi, kecepatan, radius kedai).
- **Pengajuan** izin, sakit, kasbon (batas kasbon otomatis) dan **konfirmasi** owner.
- **Gaji otomatis**: denda telat, alpa, izin/sakit, kasbon; slip yang bisa dicetak; kunci gaji bulanan.
- Owner: rincian harian per karyawan dengan koreksi beralasan, jadwal massal, pengaturan aturan + peta radius.
- Tambahan: chatbot panduan (gateway AI, Gemini, FAQ cadangan), dasbor Streamlit tim Data Science yang tersemat (plus ekspor CSV), mode gelap.

Aturan lengkap (disetujui owner): [`docs/ATURAN.md`](docs/ATURAN.md). Cara pakai: [`docs/PANDUAN.md`](docs/PANDUAN.md).

## Arsitektur
```
Browser (React + Vite + Tailwind + Axios)
   │  HTTPS, /api/v1 (cookie sesi httpOnly)
   ▼
Express API ── Joi ── services (mesin gaji = fungsi murni) ──► PostgreSQL (Supabase)
   ├──► Layanan AI penandaan presensi (FastAPI tim AE | stub lokal)
   ├──► Gateway AI / Gemini (chatbot; kunci hanya di server; FAQ cadangan)
   └──► /reports/dashboard (token singkat) ──► Dasbor Streamlit tim DS (iframe)
```

```
backend/   Express (CommonJS): routes → controllers → services → db; migrations/, seed/, tests/
frontend/  React + Vite: pages/ (employee, owner), components/, lib/, content/
dashboard/ Streamlit tim DS (app.py + paket khp/ + tes pytest), tersemat di menu Dasbor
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
Akun demo: `owner`, `raka`, `sari`, `apridho`, `gibran`, `taroqi`; kata sandi = `DEMO_PASSWORD` yang kamu isi.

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
* **API Generatif:** gateway AI kompatibel OpenAI (penyedia pertama, model diatur lewat `AI_GATEWAY_MODEL`) dan Google Gemini API (*free tier*) sebagai cadangan, diakses melalui backend Express (`backend/src/services/chatbotService.js`), lalu FAQ statis bila keduanya tidak tersedia.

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

### Verifikasi Wajah (opsional, eksperimental)
Fitur ini mati secara bawaan; owner menyalakannya di menu Pengaturan Aturan. Bila menyala, karyawan yang dikenali model diminta selfie dari kamera depan saat presensi masuk. Hasilnya **hanya menandai** presensi untuk ditinjau owner (tidak pernah menolak), dan foto dibuang setelah dicocokkan, tidak disimpan. Kode: `ai-service/face_verify_router.py`, model: `ai-service/model_face.joblib`.

* **Sumber data:** foto wajah tiga anggota tim yang memberi persetujuan, ditambah wajah subjek dari dataset publik **Olivetti Faces** (`sklearn.datasets`) sebagai kelas `unknown`. Total 82 foto: Apridho 20, Gibran 17, Taroqi 20, unknown 25. Foto mentah tidak ada di repositori ini.
* **Pembagian data:** 62 foto latih (372 setelah augmentasi 6x) dan data uji terpisah yang kecil (kelipatan 1/20).
* **Praproses:** deteksi wajah (Haar cascade), pemotongan wajah dengan margin 5%, ubah ukuran ke 64x64, CLAHE, lalu fitur HOG (`clahe_hog_64x64_v2`). Ambang kepercayaan 0,60; prediksi di bawah ambang, atau terbaca sebagai `unknown`, ditandai tidak cocok.

| Model | Akurasi | Precision | Recall | F1-Score | Catatan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **RandomForest (tuned)** | **1,00** | **1,00** | **1,00** | **1,00** | **Dipilih** |
| KNN (distance) | 1,00 | 1,00 | 1,00 | 1,00 | Setara pada data uji ini |
| SVM (RBF, tuned) | 0,95 | 0,958 | 0,95 | 0,949 | Satu kesalahan dari 20 data uji |
| LogisticRegression | 0,95 | 0,958 | 0,95 | 0,949 | Satu kesalahan dari 20 data uji |

**Keterbatasan:** nilai 1,00 berasal dari data uji yang sangat kecil dan belum diuji pada wajah di luar tiga orang itu, jadi jangan dibaca sebagai akurasi di lapangan. Model tertutup untuk 3 orang (orang lain bisa salah dikenali), belum ada pendaftaran wajah karyawan baru, dan belum diuji dengan kamera ponsel. Karena itu fitur ini hanya penanda, bukan penentu.

### Menjalankan Layanan AI (FastAPI) Secara Lokal
```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Hasil Uji
| Pengujian | Cakupan | Hasil |
| :--- | :--- | :--- |
| Tes otomatis backend (Jest, 10 suite) | Mesin gaji, aturan, presensi, pengajuan, auth, keamanan, chatbot, verifikasi wajah | 217 tes lulus |
| Tes otomatis frontend | Fungsi tampilan dan format | 38 tes lulus |
| **Total tes otomatis** | | **255 tes lulus** |
| Uji chatbot dengan model asli lewat gateway | 10 pertanyaan di luar konteks, diuji Apridho Fuadil Hadid, 20 Desember 2026 | 10 dari 10 ditolak dengan benar. Rincian: [`docs/UJI_CHATBOT.md`](docs/UJI_CHATBOT.md) |

Catatan: tes backend memakai basis data tiruan di memori, sedangkan layanan AI, gateway, dan Gemini disimulasikan. Jadi tes ini membuktikan logika dan aturan, bukan koneksi ke layanan asli. Pertanyaan **dalam** konteks hanya diuji oleh tes otomatis itu (`backend/tests/chatbot.test.js`), belum dengan model asli. Verifikasi wajah belum diuji dengan kamera ponsel, dan demo ke owner dijadwalkan 24 sampai 31 Desember 2026. Catatan kasus uji per fitur, termasuk temuan dan perbaikannya, ada di [`docs/TEST_LOG.md`](docs/TEST_LOG.md).

## Dasbor & Rekomendasi Shift (tim Data Science)

Dasbor **Streamlit** di folder [`dashboard/`](dashboard/README.md) membantu owner memantau kehadiran, potongan gaji, dan menyusun rekomendasi jadwal shift bulanan dari histori ketepatan jam masuk.

- Tampil di menu **Dasbor** aplikasi (iframe). Tanpa login terpisah: aplikasi menerbitkan token singkat (1 jam, hanya untuk dasbor) lewat `POST /auth/dashboard-token`.
- Data dari satu endpoint `GET /reports/dashboard`; angka rupiah dihitung mesin gaji yang sama dengan menu Gaji, jadi dasbor dan aplikasi tidak bisa berselisih.
- Tombol **Terapkan ke Jadwal Aplikasi** menulis jadwal (hari ini dan setelahnya, setelah konfirmasi) lewat `PUT /schedules`.
- Detail, cara menjalankan lokal, dan deploy: [`dashboard/README.md`](dashboard/README.md). Tautan produksi: https://jejakshift-dasbor.streamlit.app/
