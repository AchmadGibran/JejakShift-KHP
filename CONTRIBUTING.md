# Panduan Kontribusi

## Struktur dan alur kode
```
backend/src
  app.js         aplikasi Express (dipakai Vercel langsung);  server.js  titik masuk lokal/Docker
  config.js      seluruh variabel lingkungan, dikelompokkan (db, auth, ai, chatbot)
  routes/        pemetaan URL -> middleware -> controller (satu berkas per sumber daya)
  controllers/   tipis: baca req, panggil service, kirim respons. Tanpa SQL
  services/      logika bisnis + akses DB (satu berkas per domain); payrollEngine = fungsi murni
  middleware/    autentikasi (cookie/Bearer + CSRF), validasi Joi, penanganan galat
  validators/    skema Joi
  db/            pool (SSL Supabase) & migrasi
  lib/           pembantu murni (waktu WITA, CSV, geo, galat, rate limit)
  content/       panduan untuk chatbot (hasil npm run sync:guide)
frontend/src
  pages/         satu berkas per layar (employee/, owner/)
  components/    komponen bersama (ui, Layouts, Slip, ChatWidget, ShiftRuler)
  lib/           klien API, format, hooks, konteks (auth, toast, meta), tema
  content/       PANDUAN.md (hasil npm run sync:guide)
```
Aturan: controller tipis, logika bisnis dan SQL hanya di `services/`, `payrollEngine` tetap fungsi murni (tanpa DB/jam sistem).
Frontend: komponen dasar (Button, Card, Badge, Field, Modal, Segmented, StatTile, Help) ada di `components/ui.jsx`; pakai itu sebelum membuat gaya baru. Tabel lebar wajib punya versi kartu untuk layar < 768 px (`md:hidden` / `hidden md:block`).

## Konvensi
- Kode dan komentar teknis: nama berkas `camelCase` (backend), komponen React `PascalCase`; pesan untuk pengguna Bahasa Indonesia.
- Format otomatis: `npm run format` (Prettier, lihat `.prettierrc`); pengecekan `npm run format:check` dan `npm run lint` dijalankan CI.
- Migrasi DB: **tambah berkas baru** `NNN_nama.sql`; jangan mengedit migrasi yang sudah dijalankan. Tabel baru: aktifkan RLS (lihat `006_security_hardening.sql`).
- Panduan: edit hanya `docs/PANDUAN.md`, lalu `npm run sync:guide`.
- Commit memakai Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`), satu perubahan logis per commit.
- Cabang: `main` (stabil), `feat/...`, `fix/...`; gabungkan lewat pull request yang lolos CI.

## Yang tidak boleh diubah tanpa persetujuan owner
Aturan potongan dan skenario emas (Raka bulan lalu: potongan Rp365.000, bersih Rp2.635.000), serta daftar fitur di luar scope (`docs/PLAN.md`).

## Sebelum membuka pull request
`npm run format && npm run lint && npm test`, lalu perbarui `docs/` dan `CHANGELOG.md` bila perilaku berubah.
