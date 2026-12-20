# Deploy: Supabase + Vercel

Arsitektur produksi: **dua proyek Vercel dari satu repo** + **database Supabase**.

```
Browser ──► khp-web.vercel.app  (frontend, Vite statis)
               │  /api/*  (rewrite, satu origin → cookie sesi aman)
               ▼
            khp-api.vercel.app  (backend Express sebagai Vercel Function, region sin1)
               │  TLS + CA Supabase
               ▼
            Supabase PostgreSQL (Transaction pooler, port 6543)
```

Kenapa rewrite? Browser hanya melihat satu domain (`khp-web`), jadi cookie sesi `httpOnly` + `SameSite=Strict` bisa dipakai. Token tidak pernah disimpan di `localStorage`, sehingga tidak bisa dicuri lewat XSS.

## 1. Supabase (database)
1. Buat proyek di supabase.com. Pilih region **Southeast Asia (Singapore)** agar dekat dengan Bontang dan dengan fungsi Vercel `sin1`.
2. Simpan kata sandi database di password manager.
3. **Connect** → salin dua URL:
   - *Transaction pooler* (port **6543**) → untuk Vercel.
   - *Session pooler* (port **5432**) → untuk menjalankan migrasi & seed dari laptop.
4. **Database Settings → SSL Configuration → Download certificate**. Buka berkas `.crt`, salin isinya.
5. Opsional tapi disarankan: aktifkan **Enforce SSL**.

Aplikasi tidak memakai Data API (PostgREST) Supabase. Migrasi `006_security_hardening.sql` mengaktifkan RLS di semua tabel dan mencabut akses `anon`/`authenticated`, sehingga tabel tidak bisa dibaca lewat API Supabase walau anon key bocor. Setelah migrasi, cek **Advisors → Security** di dasbor Supabase; seharusnya tidak ada peringatan "RLS disabled".

## 2. Migrasi & data awal (dari laptop)
```bash
cd backend
cp .env.example .env
# isi DATABASE_URL = Session pooler (5432), DATABASE_CA_CERT = isi .crt (satu baris, ganti baris baru dengan \n),
#     JWT_SECRET, DEMO_PASSWORD
npm run migrate
npm run seed            # HANYA untuk demo: menghapus seluruh isi tabel lalu mengisi DATA CONTOH
```
Untuk operasional nyata **jangan** jalankan seed. Buat akun owner pertama dengan seed lalu ganti kata sandinya, atau tambahkan langsung lewat SQL (hash bcrypt).

Tiap ada berkas migrasi baru, jalankan `npm run migrate` lagi dari laptop (Vercel tidak menjalankan migrasi otomatis).

## 3. Vercel: backend
1. **Add New → Project** → pilih repo → **Root Directory: `backend`**. Framework terdeteksi Express (berkas `src/app.js`).
2. Environment Variables (Production):

| Nama | Nilai |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URL **Transaction pooler** (6543) |
| `DATABASE_CA_CERT` | isi sertifikat CA Supabase (`\n` di setiap baris baru) |
| `JWT_SECRET` | acak ≥ 32 karakter (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `CORS_ORIGINS` | domain frontend, mis. `https://khp-web.vercel.app` (wajib: browser tetap mengirim `Origin` lewat rewrite) |
| `DEMO_MODE` | `true` saat demo ke reviewer, `false` saat dipakai kedai |
| `AI_GATEWAY_BASE_URL` / `AI_GATEWAY_API_KEY` / `AI_GATEWAY_MODEL` | gateway AI kompatibel OpenAI (opsional, dicoba lebih dulu; isi ketiganya) |
| `GEMINI_API_KEY` | kunci Gemini (opsional, cadangan setelah gateway) |
| `GEMINI_MODEL` | `gemini-3.5-flash` (bawaan) |
| `AI_MODE` / `AI_SERVICE_URL` | `stub`, atau `remote` + URL layanan tim AE |

3. Region fungsi sudah `sin1` lewat `backend/vercel.json`.
4. Deploy, lalu buka `https://<backend>.vercel.app/api/v1/health` → harus `"db": "up"`.

## 4. Vercel: frontend
1. **Add New → Project** → repo yang sama → **Root Directory: `frontend`** (Framework: Vite).
2. Edit `frontend/vercel.json`: ganti `GANTI-DENGAN-URL-BACKEND.vercel.app` dengan domain backend dari langkah 3, commit, push.
3. Environment Variables: `VITE_API_BASE_URL=/api/v1` (bawaan, boleh tidak diisi), `VITE_DASHBOARD_URL` = URL dasbor Streamlit, mis. `https://jejakshift-dasbor.streamlit.app` (opsional; harus HTTPS).
4. Deploy, buka domain frontend, masuk dengan akun demo.
5. Kembali ke proyek backend: pastikan `CORS_ORIGINS` berisi domain frontend ini (bila domain berubah, perbarui lalu redeploy).

`frontend/vercel.json` juga memasang header keamanan: CSP (hanya skrip dari domain sendiri + hash skrip tema), HSTS, `X-Frame-Options: DENY`, `Permissions-Policy` (lokasi dan kamera hanya untuk situs ini; kamera dipakai verifikasi wajah opsional). Bila `VITE_DASHBOARD_URL` bukan `*.streamlit.app`, tambahkan domainnya ke `frame-src`.

## 4a. Dasbor Streamlit (tim Data Science)
1. [share.streamlit.io](https://share.streamlit.io) → **Create app** → repo `AchmadGibran/JejakShift-KHP`, branch `main`, **Main file path `dashboard/app.py`**.
2. **Advanced settings → Secrets**: `KHP_API_URL = "https://<backend>.vercel.app/api/v1"`. Jangan isi username/kata sandi (dasbor tidak memakainya).
3. Salin alamat aplikasi ke `VITE_DASHBOARD_URL` di proyek Vercel frontend, lalu **Redeploy**.
4. Uji: masuk sebagai owner → menu **Dasbor & Ekspor** → dasbor tampil tanpa login. Membuka alamat Streamlit langsung (tanpa token) hanya menampilkan petunjuk, bukan data.
5. Perubahan kode dasbor: push ke `main`; Streamlit Cloud memperbarui sendiri dalam ±1 menit.

## 4b. Layanan AI (`khp-ai`, opsional)
Tanpa langkah ini aplikasi tetap jalan dengan penandaan aturan sederhana (`ai: stub` di health check).
1. Vercel → **Add New → Project** → impor repo yang sama → **Root Directory: `ai-service`**. Framework terdeteksi sebagai FastAPI/Python; tidak ada Environment Variable yang perlu diisi.
2. Deploy, lalu buka `https://<domain-ai>/health` → harus muncul `{"status":"ok","model":"RandomForest..."}`.
3. Di proyek backend (`khp-api`) → Environment Variables: `AI_MODE=remote`, `AI_SERVICE_URL=https://<domain-ai>` (tanpa garis miring di akhir). Redeploy backend.
4. Cek `khp-api…/api/v1/health` → `ai: up`.

Catatan: panggilan pertama setelah layanan lama tidak dipakai bisa lambat (cold start). Bila lewat 3 detik, presensi tetap tersimpan dengan status AI "tidak tersedia" dan owner bisa menjalankan analisis ulang. Radius dan titik kedai dikirim backend dari Pengaturan Aturan, jadi layanan AI mengikuti pengaturan owner.

## 5. Uji setelah deploy (checklist)
- [ ] `/api/v1/health` → `db: up` (dan `ai: up` bila layanan AI disambungkan).
- [ ] Masuk sebagai owner dan karyawan di ponsel (HTTPS wajib untuk GPS).
- [ ] Presensi masuk meminta izin lokasi; tanpa izin muncul pesan yang jelas.
- [ ] Console browser bersih dari pelanggaran CSP.
- [ ] Ganti kata sandi → sesi di perangkat lain keluar sendiri.
- [ ] Supabase **Advisors → Security** tanpa peringatan RLS.
- [ ] `/api/docs` tidak bisa dibuka di produksi (Swagger mati kecuali `ENABLE_DOCS=true`).

## Catatan operasional
- **Backup**: paket gratis Supabase hanya punya backup harian terbatas; ekspor rutin (`pg_dump` dengan Session pooler) sebulan sekali, simpan di tempat aman.
- **Rate limit** di produksi disimpan di tabel `rate_limits` (dibagi antar-instans serverless). Baris lama dibersihkan otomatis.
- **Tanpa Vercel?** `docker compose up --build` menjalankan semuanya di satu mesin (nginx meneruskan `/api` ke backend).
- **Ubin peta** memakai OpenStreetMap; cukup untuk owner yang sesekali mengatur radius. Bila trafik besar, pakai penyedia ubin berbayar.


## Verifikasi wajah (opsional)
Saklar ada di Pengaturan Aturan dan **mati bawaan**. Syarat agar berfungsi: `AI_MODE=remote` dan `AI_SERVICE_URL` mengarah ke `khp-ai` (yang memuat `/v1/attendance/face-verify`). Daftar akun yang dikenali model diatur lewat env `FACE_LABELS` (pisahkan koma, bawaan `apridho,gibran,taroqi`); batas waktu panggilan lewat `FACE_TIMEOUT_MS` (bawaan 8000). Foto tidak disimpan. Uji dulu di ponsel sebelum dinyalakan untuk semua orang.
