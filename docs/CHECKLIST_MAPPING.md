# CHECKLIST_MAPPING — Main Quest & Side Quest Fullstack

Status: **Terpenuhi** = ada dan terbukti berjalan/teruji; **Sebagian** = kode ada tetapi belum terbukti penuh (lihat `TEST_LOG.md`); **Belum** = belum dikerjakan/dilakukan.

## Main Quest
| Item | Status | Lokasi bukti | Catatan kekurangan |
|---|---|---|---|
| Menyelesaikan satu masalah UMKM yang jelas untuk pengguna spesifik | Terpenuhi | `README.md`, `docs/PLAN.md`; alur presensi → pengajuan → potongan → slip | Masih prototype untuk demonstrasi |
| Minimal 2 fitur utama yang menjawab masalah | Sebagian | Presensi (`/attendance`), pengajuan (`/requests`), potongan & slip (`/payroll`) | Mesin potongan teruji; alur lewat DB asli belum dijalankan lengkap |
| Hasil sesuai aksi/input pengguna | Sebagian | Menu Beranda, Pengajuan, Konfirmasi, Gaji | Uji integrasi dengan PostgreSQL belum |
| Tanda jelas berhasil/gagal/diproses | Sebagian | `components/ui.jsx` (Button loading, toast, Alert, ErrorState) | Belum dicoba di semua layar |
| Mudah dipakai UMKM dengan panduan jelas | Sebagian | `docs/PANDUAN.md`, halaman Panduan, chatbot | Belum diuji ke pengguna |
| Dapat diakses publik lewat browser termasuk ponsel | Belum | `frontend/vercel.json`, `backend/vercel.json`, `docs/DEPLOY.md`; tata letak ponsel (navigasi bawah, kartu) | Deploy ke Vercel belum dilakukan; tampilan 390 px sudah dicek di pratinjau, belum di ponsel nyata |

## Side Quest
| Item | Status | Lokasi bukti | Catatan kekurangan |
|---|---|---|---|
| FE & BE terpisah via network, Vite, Express `/api/v1`, CSS framework + komponen modern, Axios | Terpenuhi | `frontend/` (Vite, Tailwind, Headless UI, Axios), `backend/` (Express) | Berjalan di lokal; struktur `routes → controllers → services` sesuai handoff |
| Data persisten PostgreSQL | Terpenuhi | `backend/migrations/*`, seed; tim melihat data tampil dari DB | Migrasi 002 belum dijalankan |
| Layanan Gen AI diakses lewat backend | Sebagian | `services/chatbotService.js` | Gemini asli belum diuji; FAQ cadangan teruji |
| Hasil Data Science tampil di fitur relevan | Sebagian | Menu Dasbor (iframe Streamlit, `dashboard/`), `GET /reports/dashboard`, `/reports/*.csv`, `docs/data_contoh/` | Dasbor tersambung langsung ke API lewat token singkat; rekomendasi jadwal dapat diterapkan ke menu Jadwal |
| Riwayat Gen AI tersimpan di DB | Sebagian | Tabel `chat_sessions`, `chat_messages` | Diuji dengan DB tiruan, belum PostgreSQL |
| Validasi Joi | Terpenuhi | `validators/schemas.js`, `middleware/validate.js`; `tests/api.test.js` lulus (Jest + Supertest asli) | Uji validasi dengan DB asli (alur setuju/tolak) belum |
| Kegagalan aplikasi/layanan AI/DS ditangani pesan jelas | Sebagian | `middleware/error.js`, `aiService.js`, `chatbotService.js` | Kegagalan chatbot teruji (tiruan); layanan AI remote belum |
| Mockup sebelum pengembangan | Sebagian | `docs/mockup/index.html` (6 layar sesuai `04`) | Dibuat bersamaan dengan kode, bukan sebelum |
| Antarmuka responsif dengan keputusan desain jelas | Sebagian | `docs/DESAIN.md` (ubin hitam-putih, navigasi bawah owner, tabel → kartu) | Dicek di pratinjau 390/1280 px; belum di perangkat nyata |
| Git: commit bermakna, Conventional Commits | Belum | `CHANGELOG.md` (usulan pesan commit) | Riwayat commit dibuat tim di repo mereka |
| Kontrak API/format data disepakati lebih dulu | Terpenuhi | Handoff `03`, `docs/API.md`, `docs/kamus_data.md` | Penambahan di luar kontrak dicatat di `ATURAN.md` dan `PERUBAHAN_DARI_PROJECT_PLAN.md` |
| Deploy free tier | Belum | Vercel + Supabase (`docs/DEPLOY.md`) | Belum dilakukan |
