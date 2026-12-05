# Catatan Update v3 — untuk room Claude berikutnya

Konteks: aplikasi presensi + potongan gaji Kedai Hitam Putih (Bontang). Monorepo `frontend/` (React+Vite+Tailwind), `backend/` (Express+PostgreSQL+Joi). Dokumen asli: `SPEC_FULLSTACK_GABUNGAN.md` (di Project). Update ini mengubah beberapa aturan di spec `02`; **angka/aturan di berkas ini menang atas spec lama**.

## 1. Aturan bisnis TERBARU (sumber kebenaran: `backend/src/services/payrollEngine.js`)
| Kondisi | Hasil |
|---|---|
| Telat ≤ 20 mnt | Hadir, tanpa denda |
| Telat 21–59 mnt | Terlambat; denda = ceil((telat − 20) ÷ 10) × Rp5.000 (rumus tetap) |
| Telat ≥ 60 mnt (`late_absent_min`, sudah termasuk toleransi) | **Alpa** (presensi tetap tersimpan) |
| Alpa | potong 1 hari gaji + denda `rejected_leave_penalty` (Rp25.000). Tanpa opsi lain |
| Izin/sakit **disetujui** | potong 1 hari gaji, **tanpa denda** |
| Izin **ditolak** | = alpa (1 hari + denda) |
| Presensi ditandai **Tidak valid** oleh owner | = alpa; **Valid** / belum ditinjau = normal |
| Kasbon disetujui | dipotong sekali penuh; alasan pengajuan tampil di slip (`kasbonItems`) |
Gaji bulan = gaji harian × hari terjadwal. **Gaji sementara** (`accruedNet`) = (hadir+terlambat) × gaji harian − denda telat − denda alpa − kasbon, minimal 0.
Gaji dihitung *live* dari data (bukan disalin), jadi keputusan owner atas pengajuan/tinjauan langsung tampil di Ringkasan Gaji, Detail Karyawan, dan slip — kecuali bulan sudah **dikunci** (snapshot).

## 2. Perubahan kode (ringkas)
- Backend: `lib/defaultRules.js` (kunci aturan disederhanakan: hapus `late_calc_mode`, `absence_deduction_mode`, `absence_fixed_amount`, `approved_leave_deduct`, `approved_sick_deduct`; tambah `late_absent_min`), `services/payrollEngine.js`, `services/payrollService.js` (ikut `owner_review`, `kasbon.reason`), `services/attendanceService.js` (`LOCATION_REQUIRED`, jarak/radius), `controllers/attendanceController.js` (review ditolak bila bulan terkunci), migrasi `005_location_radius.sql`, validator aturan.
- Frontend: `components/Slip.jsx` (gaji sementara, rincian kasbon+alasan, tabel rincian tanpa scroll), `index.css` (CSS cetak), `components/GeoMap.jsx` (BARU, Leaflet), `pages/owner/Rules.jsx`, `pages/owner/Attendance.jsx` (penjelasan tinjauan, status radius), `pages/employee/Home.jsx` (lokasi wajib, gaji sementara), `lib/payroll.js`.
- Keamanan/infra: `config.js`, `app.js`, `middleware/auth.js`, `routes/auth.js`, `db/pool.js`, `frontend/public/_headers`, `.github/workflows/ci.yml`, `render.yaml`.
- Dokumen: `PANDUAN.md` (+ salinan chatbot), `ASUMSI.md` (baris 1–4, 9, 15–17), `kamus_data.md`, `API.md`, `CHANGELOG.md`; chatbot FAQ diperbarui.

## 3. Jawaban atas 12 poin permintaan
1. Izin/sakit/kasbon → langsung tercermin di gaji & detail karyawan (live). Disetujui = dipotong tanpa denda; ditolak = alpa. ✔
2. Telat ≥ 60 mnt = alpa. ✔ (59 mnt → denda Rp20.000)
3. "Perlu ditinjau" = presensi tampak janggal; Valid = diakui, Tidak valid = alpa. Penjelasan ada di UI. ✔
4. Gaji sementara ditambahkan (slip + Beranda karyawan). ✔
5–6. Rumus alpa & telat dibuat tetap, opsi dihapus dari Pengaturan. ✔
7. Alasan kasbon tampil di slip. ✔
8. Cetak slip: tabel tak lagi di dalam area scroll; CSS cetak melepas batas tinggi/overflow. Diuji dengan PDF (30 baris tercetak utuh). ✔
9. Lokasi wajib di server & UI. Catatan: koordinat dikirim klien sehingga bisa dipalsukan; mitigasi = akurasi/kecepatan (heuristik AI) + tinjauan owner.
10. Peta Leaflet + lingkaran radius, penanda bisa diseret/klik, penggeser radius. **Belum dijalankan di browser** (lihat §4).
11. Audit keamanan: lihat §5.
12. Berkas ini.

## 4. Belum diverifikasi / perlu dilakukan
- Lingkungan tempat update ini dikerjakan **tanpa akses npm/jaringan**: `jest`, `vitest`, `eslint`, `vite build`, dan `docker compose` **tidak dijalankan**. Yang dijalankan: tes mesin gaji (29), tes presensi (14), tes seed (3) lewat pengganti jest sederhana; pemeriksaan sintaks semua berkas JSX; uji cetak PDF dengan HTML tiruan.
- **Wajib:** `npm install` (memasang `leaflet` baru), lalu `npm run lint && npm test && npm run build`, `npm run migrate` (migrasi 005), buka halaman Pengaturan untuk mencoba peta. Peta memakai ubin OpenStreetMap (cukup untuk demo; produksi pertimbangkan penyedia ubin berbayar).
- Tes API (`api.test.js`, `auth.test.js`, `chatbot.test.js`) belum dijalankan ulang; kemungkinan perlu menyesuaikan bila memakai kunci aturan lama.
- Tes baru yang disarankan: API `PATCH /attendance/:id/review` pada bulan terkunci (409), `PUT /settings/rules` menolak kunci lama (400).
- Tidak ada `package-lock.json` di zip → buat dengan `npm install`, commit, lalu ganti Dockerfile ke `npm ci`.

## 5. Temuan keamanan & integrasi
Sudah diperbaiki: JWT dikunci HS256; rahasia produksi ≥ 32 karakter; Swagger mati di produksi (`ENABLE_DOCS=true` untuk menyalakan); `Cache-Control: no-store` untuk API; limiter login per IP+username; error pool DB tidak mematikan proses; `DEMO_MODE` default `false` di produksi; header keamanan + CSP (Report-Only) untuk frontend; `npm audit` di CI; tinjauan presensi dikunci bila bulan terkunci.
Sudah baik sebelumnya: bcrypt, Joi `stripUnknown`, query berparameter, peran dicek di DB (akun nonaktif langsung ditolak), CORS ketat, helmet, rate limit global & chatbot, galat tanpa stack trace, Gemini hanya dari server.
Masih terbuka (catat sebelum deploy produksi): token di `localStorage` (rentan XSS; CSP membantu, alternatif cookie httpOnly); token lama tetap berlaku setelah ganti sandi sampai kedaluwarsa (8 jam); belum ada kebijakan sandi selain min. 8 karakter; belum ada backup DB terjadwal (Neon free: atur PITR/ekspor); `DEMO_MODE` & akun demo harus dimatikan/diganti saat operasional nyata; ubah CSP dari Report-Only ke enforce setelah diuji; Geolocation butuh HTTPS (Netlify/Render sudah HTTPS).

## 6. Pertanyaan untuk owner (konfirmasi)
Denda alpa Rp25.000 · batas telat 60 menit = alpa · izin/sakit disetujui tidak digaji · presensi tidak valid = alpa · koordinat & radius kedai · apakah di luar radius perlu ditolak (sekarang hanya ditandai).

## Revisi kecil (setelah v3)
- Tombol Valid/Tidak valid disembunyikan untuk presensi yang sudah alpa otomatis (telat >= 60 mnt); tidak dihitung di kartu "Perlu ditinjau".
- Slip: label "Gaji hari tidak masuk" diganti "Potongan gaji harian karena tidak masuk (alpa 1 hari, ...)"; "Denda alpa".
- Slip dirampingkan: jumlah hari tidak diulang di label, catatan penjelas disembunyikan saat cetak, kalimat DATA CONTOH di bawah dihapus (lencana tetap), rekap hanya kategori bernilai.
- Perbaikan: hapus opsi validate.keyGeneratorIpFallback (tidak dikenal express-rate-limit v7) dari limiter login.
