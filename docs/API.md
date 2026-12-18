# Ringkasan API

Base URL `/api/v1`; dokumentasi interaktif di `/api/docs` (Swagger, mati di produksi kecuali `ENABLE_DOCS=true`).
Autentikasi: browser memakai cookie `khp_session` (httpOnly, SameSite=Strict, 8 jam) yang dipasang saat login; klien API boleh memakai `Authorization: Bearer <JWT>` dari respons login. Permintaan yang mengubah data lewat cookie wajib membawa header `X-Requested-With: XMLHttpRequest`.
Sukses `{ "success": true, "data": ..., "meta"?: ... }`; gagal `{ "success": false, "error": { "code", "message", "details"? } }`.

| Metode & path | Peran | Fungsi |
|---|---|---|
| GET `/health` | publik | Status server, DB, AI, mode demo |
| POST `/auth/login` | publik | Cookie sesi + JWT + profil (dibatasi 10 percobaan gagal / 15 menit per IP+username) |
| POST `/auth/logout` | publik | Menghapus cookie sesi |
| GET `/auth/me`, POST `/auth/change-password` | semua | Profil; ganti kata sandi (sesi lain berakhir, sesi ini diperbarui) |
| GET/POST `/employees`, GET/PUT `/employees/:id`, PATCH `/employees/:id/active` | owner | Kelola karyawan |
| GET `/shifts` (semua); POST/PUT/DELETE `/shifts` | owner | Definisi shift |
| GET `/schedules?month=&employeeId=`; PUT `/schedules` (body: **array** `[{userId,date,shiftId|null}]`, maks 1000 sel) | GET semua (karyawan: miliknya); PUT owner | Jadwal |
| POST `/attendance/check-in`, `/attendance/check-out`, GET `/attendance/today` | karyawan | Presensi |
| GET `/attendance?month=&employeeId=` | owner semua; karyawan miliknya | Riwayat |
| POST `/attendance/manual` | owner | Koreksi/isi presensi manual (alasan wajib, ditandai `source=manual`, tercatat di audit) |
| PATCH `/attendance/:id/review`, POST `/attendance/:id/analyze` | owner | Tinjau / analisis ulang |
| POST `/requests`, PATCH `/requests/:id/cancel` | karyawan | Ajukan / batalkan |
| GET `/requests?status=&type=&month=` | owner semua; karyawan miliknya | Daftar tunggal |
| PATCH `/requests/:id/decision` | owner | Setujui/tolak (+`deductMonth` untuk kasbon) |
| GET/PUT `/settings/rules` | GET semua; PUT owner | Aturan potongan |
| GET `/payroll?month=`, GET `/payroll/:employeeId?month=` | owner | Ringkasan & rincian |
| POST `/payroll/finalize`, POST `/payroll/reopen` (`{month}`) | owner | Kunci / buka kunci gaji bulan (snapshot; kunci hanya untuk bulan yang sudah berakhir) |
| GET `/me/payroll?month=` | karyawan | Slip sendiri |
| GET `/reports/{attendance,requests,payroll}.csv?month=` | owner | Ekspor CSV (Excel/Sheets) |
| GET `/reports/dashboard?months=4` | owner (boleh token dasbor) | Paket data dasbor Streamlit: karyawan, shift, aturan, hari kerja dengan status/denda/potongan dari mesin gaji, ringkasan gaji per karyawan-bulan. Tanpa koordinat GPS, telepon, atau username |
| POST `/auth/dashboard-token` | owner (token login biasa) | Token dasbor berumur 1 jam (`scope=dashboard`) untuk iframe Streamlit. Hanya berlaku untuk `GET /reports/dashboard` dan `PUT /schedules` (tanggal hari ini dan setelahnya); rute lain dijawab 403 |
| POST `/chatbot/ask`, GET `/chatbot/history` | semua | Chatbot panduan (≤ 500 karakter; batas per pengguna per menit) |

Karyawan memakai `dailyWage` (gaji harian); respons gaji memuat `dailyWage` dan `grossPay` (= `dailyWage` × hari terjadwal).

Respons `/payroll*` dan `/me/payroll` memuat `finalized` (boolean) dan `finalizedAt` bila bulan terkunci. Seluruh `/api/v1` dibatasi 300 permintaan/menit per sesi (atau per IP tanpa sesi) (`RATE_LIMITED` 429); di produksi hitungan disimpan di tabel `rate_limits`. Peran, status aktif, dan waktu ganti sandi diperiksa di setiap permintaan (cache 15 detik; dibersihkan seketika saat akun dinonaktifkan atau sandinya diganti). Respons gaji memuat `overLegalCap`/`legalCapNote` bila denda + kasbon > 50% upah.

Kode galat: `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `SESSION_REPLACED` 401 (akun karyawan dipakai masuk di perangkat lain), `FORBIDDEN` 403, `NOT_FOUND` 404, `ALREADY_CHECKED_IN` 409, `ALREADY_CHECKED_OUT` 409, `NOT_CHECKED_IN` 409, `OVERLAPPING_REQUEST` 409, `ALREADY_DECIDED` 409, `IN_USE` 409, `MONTH_LOCKED` 409, `NO_SCHEDULE` 422, `DATE_LOCKED` 422, `LOCATION_REQUIRED` 422, `OUTSIDE_CHECKIN_WINDOW` 422, `CHECKIN_CLOSED` 422 (lewat batas alpa), `RATE_LIMITED` 429, `INTERNAL` 500, `AI_UNAVAILABLE` 503, `CHATBOT_QUOTA` 503, `CHATBOT_TIMEOUT` 504.

## Kontrak layanan AI (dibuat tim AE; backend sebagai klien)
`POST {AI_SERVICE_URL}/v1/attendance/anomaly` (timeout 3 dtk, 1 retry untuk galat jaringan/5xx) dan `GET {AI_SERVICE_URL}/health`.
Request: `attendanceId, employeeId, checkInAt, shiftStart, lateMinutes, lat, lng, accuracyM, previous{checkInAt,lat,lng}`.
Response: `attendanceId, isSuspicious, score, reasons[], modelVersion`. Galat 422/5xx/timeout: presensi tetap tersimpan, `ai_status='unavailable'`.
`AI_MODE=stub` memakai aturan lokal dengan bentuk respons identik (akurasi > 100 m; kecepatan > 120 km/jam; waktu > 3 jam dari jadwal).
