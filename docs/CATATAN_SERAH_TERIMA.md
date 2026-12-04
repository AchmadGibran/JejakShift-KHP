# Catatan serah terima (per 3 Des 2026)

Status terakhir proyek, untuk dilanjutkan di sesi/akun lain.

## Sudah dikerjakan
- Model gaji per hari: `users.daily_wage`; gaji pokok bulan = gaji per hari × hari terjadwal; alpa = izin ditolak = 1 × gaji per hari + Rp25.000 (migrasi `003_daily_wage.sql`).
- Lint: `eqeqeq` diubah menjadi `['error', 'always', { null: 'ignore' }]` (idiom `x != null` disengaja) di backend dan frontend; direktif eslint yang tak terpakai di `error.js` dihapus.
- `useAsync(fn)` disederhanakan (parameter `deps` dihapus); semua pemanggil memakai `useAsync(load)`.

## Belum diverifikasi (jalankan sendiri, tempel hasil asli ke docs/TEST_LOG.md)
`npm run lint`, `npm test`, `npm run build`, alur utama di `npm run dev`.

## Rencana berikutnya
1. Push ke GitHub (pastikan `.env` tidak ikut; `git status` sebelum commit).
2. Deploy: Neon (DB) → Render (backend, jalankan migrate + seed) → Netlify (frontend). Isi `CORS_ORIGINS` dengan alamat frontend.
3. Perbarui Project Plan (aturan gaji per hari, kelipatan denda, fitur tambahan) dan `docs/ASUMSI.md`.
4. Pertanyaan konfirmasi owner: hari kerja dari jadwal atau jumlah tetap? alpa = izin ditolak = harian + Rp25.000 atau hanya Rp25.000? kelipatan denda setelah toleransi atau dari menit pertama? gaji per hari tiap karyawan?
5. Sebelum dipakai nyata: baca Terms of Service hosting (komersial) dan siapkan paket berbayar kecil untuk backend/DB.
