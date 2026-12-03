# Rencana Pengerjaan

Urutan sesuai `06_ATURAN_KERJA`: DB + seed → mesin potongan → endpoint → UI → status/galat → AI stub + chatbot → dokumen.

| # | Tugas | Berkas utama | Kriteria selesai | Verifikasi |
|---|---|---|---|---|
| 1 | Skema DB, migrasi, seed deterministik | `backend/migrations/001_init.sql`, `seed/data.js`, `seed/seed.js` | Migrasi berjalan; seed dapat diulang; skenario emas muncul di data | `npm run migrate && npm run seed` |
| 2 | Mesin potongan (fungsi murni, TDD) | `src/services/payrollEngine.js`, `tests/payrollEngine.test.js` | 100% kasus emas lulus | `npm test` |
| 3 | Auth, peran, karyawan, shift, jadwal | `routes/auth.js`, `routes/staff.js` | Karyawan tidak bisa membuka endpoint owner | `tests/api.test.js` |
| 4 | Presensi + penandaan AI (stub/remote) | `services/attendanceService.js`, `aiService.js` | Ganda ditolak, di luar jadwal ditolak, AI mati tidak menggagalkan presensi | tes logika + manual |
| 5 | Pengajuan, keputusan, aturan, payroll, CSV | `routes/requests.js`, `finance.js` | Status sesuai putusan; validasi Joi | tes API + manual |
| 6 | Chatbot (Gemini + FAQ cadangan + rate limit) | `services/chatbotService.js` | Menolak di luar konteks; kuota/lambat ditangani | tes FAQ + manual |
| 7 | Frontend karyawan (mobile-first) | `frontend/src/pages/employee/*` | Alur presensi → pengajuan → slip | build + manual 390 px |
| 8 | Frontend owner | `frontend/src/pages/owner/*` | Konfirmasi, jadwal, presensi, gaji, aturan, dasbor | build + manual |
| 9 | Dokumen, Docker, CI, bukti uji | `docs/*`, `docker-compose.yml`, `.github/workflows/ci.yml` | `docker compose up` berjalan; TEST_LOG jujur | lihat `TEST_LOG.md` |
