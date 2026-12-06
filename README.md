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
