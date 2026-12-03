# Panduan Kontribusi

## Struktur dan alur kode
```
backend/src
  routes/        pemetaan URL -> middleware -> controller (satu berkas per sumber daya)
  controllers/   menerjemahkan HTTP <-> layanan (baca req, panggil service, kirim respons)
  services/      logika bisnis (mesin potongan, presensi, chatbot, AI); tidak mengenal HTTP
  middleware/    autentikasi, validasi Joi, penanganan galat
  validators/    skema Joi
  db/            koneksi pool & migrasi;  lib/  fungsi pembantu murni (waktu WITA, CSV, geo, galat)
frontend/src
  pages/         satu berkas per layar (employee/, owner/)
  components/    komponen bersama (ui, layout, slip, chatbot)
  lib/           klien API, format, hooks, konteks (auth, toast)
```
Aturan: controller tipis, logika bisnis hanya di `services/`, `payrollEngine` tetap fungsi murni (tanpa DB/jam sistem).

## Konvensi
- Kode dan komentar teknis: nama berkas `camelCase` (backend), komponen React `PascalCase`; pesan untuk pengguna Bahasa Indonesia.
- Format otomatis: `npm run format` (Prettier, lihat `.prettierrc`); pengecekan `npm run format:check` dan `npm run lint` dijalankan CI.
- Migrasi DB: **tambah berkas baru** `NNN_nama.sql`; jangan mengedit migrasi yang sudah dijalankan.
- Commit memakai Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`), satu perubahan logis per commit.
- Cabang: `main` (stabil), `feat/...`, `fix/...`; gabungkan lewat pull request yang lolos CI.

## Yang tidak boleh diubah tanpa persetujuan owner
Aturan potongan dan skenario emas (Raka bulan lalu: potongan Rp365.000, bersih Rp2.635.000), serta daftar fitur di luar scope (`docs/PLAN.md`).

## Sebelum membuka pull request
`npm run format && npm run lint && npm test`, lalu perbarui `docs/` dan `CHANGELOG.md` bila perilaku berubah.
