# Ringkasan API

Base URL `/api/v1`; dokumentasi interaktif di `/api/docs` (Swagger). Autentikasi `Authorization: Bearer <JWT>` (8 jam).
Sukses `{ "success": true, "data": ..., "meta"?: ... }`; gagal `{ "success": false, "error": { "code", "message", "details"? } }`.

| Metode & path | Peran | Fungsi |
|---|---|---|
| GET `/health` | publik | Status server, DB, AI, mode demo |
| POST `/auth/login` | publik | JWT + profil (dibatasi 10 percobaan gagal / 15 menit) |
| GET `/auth/me`, POST `/auth/change-password` | semua | Profil, ganti kata sandi |
| GET/POST `/employees`, GET/PUT `/employees/:id`, PATCH `/employees/:id/active` | owner | Kelola karyawan |
| GET `/shifts` (semua); POST/PUT/DELETE `/shifts` | owner | Definisi shift |
| GET `/schedules?month=&employeeId=`; PUT `/schedules` | GET semua (karyawan: miliknya); PUT owner | Jadwal |
| POST `/attendance/check-in`, `/attendance/check-out`, GET `/attendance/today` | karyawan | Presensi |
| GET `/attendance?month=&employeeId=` | owner semua; karyawan miliknya | Riwayat |
| POST `/attendance/manual` | owner | Koreksi/isi presensi manual (alasan wajib, ditandai `source=manual`, tercatat di audit) |
| PATCH `/attendance/:id/review`, POST `/attendance/:id/analyze` | owner | Tinjau / analisis ulang |
| POST `/requests`, PATCH `/requests/:id/cancel` | karyawan | Ajukan / batalkan |
| GET `/requests?status=&type=&month=` | owner semua; karyawan miliknya | Daftar tunggal |
| PATCH `/requests/:id/decision` | owner | Setujui/tolak (+`deductMonth` untuk kasbon) |
| GET/PUT `/settings/rules` | GET semua; PUT owner | Aturan potongan |
| GET `/payroll?month=`, GET `/payroll/:employeeId?month=` | owner | Ringkasan & rincian |
| POST `/payroll/finalize`, POST `/payroll/reopen` (`{month}`) | owner | Kunci / buka kunci gaji bulan (snapshot; hanya bulan yang sudah berjalan) |
| GET `/me/payroll?month=` | karyawan | Slip sendiri |
| GET `/reports/{attendance,requests,payroll}.csv?month=` | owner | Ekspor untuk Streamlit |
| POST `/chatbot/ask`, GET `/chatbot/history` | semua | Chatbot panduan (≤ 500 karakter; batas per pengguna per menit) |

Karyawan memakai `dailyWage` (gaji harian); respons gaji memuat `dailyWage` dan `grossPay` (= `dailyWage` × hari terjadwal).

Respons `/payroll*` dan `/me/payroll` memuat `finalized` (boolean) dan `finalizedAt` bila bulan terkunci. Seluruh `/api/v1` dibatasi 300 permintaan/menit per IP (`RATE_LIMITED` 429). Peran dan status aktif akun diperiksa di setiap permintaan (cache 15 detik; dibersihkan seketika saat akun dinonaktifkan).

Kode galat: `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `ALREADY_CHECKED_IN` 409, `NOT_CHECKED_IN` 409, `OVERLAPPING_REQUEST` 409, `ALREADY_DECIDED` 409, `IN_USE` 409, `MONTH_LOCKED` 409, `NO_SCHEDULE` 422, `LOCATION_REQUIRED` 422, `OUTSIDE_CHECKIN_WINDOW` 422, `RATE_LIMITED` 429, `INTERNAL` 500, `AI_UNAVAILABLE` 503, `CHATBOT_QUOTA` 503, `CHATBOT_TIMEOUT` 504.

## Kontrak layanan AI (dibuat tim AE; backend sebagai klien)
`POST {AI_SERVICE_URL}/v1/attendance/anomaly` (timeout 3 dtk, 1 retry untuk galat jaringan/5xx) dan `GET {AI_SERVICE_URL}/health`.
Request: `attendanceId, employeeId, checkInAt, shiftStart, lateMinutes, lat, lng, accuracyM, previous{checkInAt,lat,lng}`.
Response: `attendanceId, isSuspicious, score, reasons[], modelVersion`. Galat 422/5xx/timeout: presensi tetap tersimpan, `ai_status='unavailable'`.
`AI_MODE=stub` memakai aturan lokal dengan bentuk respons identik (akurasi > 100 m; kecepatan > 120 km/jam; waktu > 3 jam dari jadwal).
