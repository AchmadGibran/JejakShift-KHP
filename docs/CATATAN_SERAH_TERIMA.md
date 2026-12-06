# Catatan serah terima (v4, 6 Des 2026)

Untuk anggota tim atau sesi Claude berikutnya. Detail perubahan di `CHANGELOG.md`.

## Status
- Aturan gaji & presensi **sudah disetujui owner** (`ATURAN.md`); label "asumsi tim" dihapus dari aplikasi.
- Database pindah ke **Supabase**, hosting ke **Vercel** (`DEPLOY.md`). Konfigurasi Render/Netlify dihapus.
- Sesi memakai cookie httpOnly; frontend memanggil `/api/v1` di origin yang sama (proxy Vite lokal, rewrite Vercel, nginx Docker).
- Desain ulang UI + tata letak ponsel untuk owner (`DESAIN.md` §Pembaruan v4).

## Wajib dilakukan sebelum demo
1. `npm install` di akar repo, lalu `npm run lint && npm test && npm run build`. Catat hasil di `TEST_LOG.md`.
2. `npm run migrate` ke Supabase (migrasi baru: `006_security_hardening.sql`).
3. Ganti URL backend di `frontend/vercel.json`, deploy dua proyek Vercel, jalankan checklist `DEPLOY.md` §5.
4. Perbarui Project Brief dari `PERUBAHAN_DARI_PROJECT_PLAN.md`.

## Pertanyaan lanjutan untuk owner (lihat `ANALISIS.md` §1)
Sakit dengan surat dokter tetap dipotong atau tidak? Batas kasbon perlu dikurangi denda? Setuju aturan denda dilampirkan di perjanjian kerja?
