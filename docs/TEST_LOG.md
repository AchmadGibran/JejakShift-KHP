# TEST_LOG — kasus uji dan hasil nyata

## v4 (Desember 2026): Supabase/Vercel, keamanan, desain ulang
Lingkungan pengerjaan v4 tanpa akses npm/jaringan, jadi Jest/Vitest/Vite asli **belum** dijalankan. Yang dijalankan sungguhan:

| Pemeriksaan | Cara | Hasil |
|---|---|---|
| Tes backend murni + layanan (DB tiruan) | Berkas Jest dijalankan dengan shim mini: payrollEngine 31, logic 19, seedGolden 3, attendance.service 14, chatbot 36, auth 5, **security 13 (baru)** | **121 lulus, 0 gagal** |
| Rangkaian rute Express | `require('./src/app')` dengan stub paket, mode test dan produksi (rate limit DB) | Semua handler terdefinisi |
| Lint backend | ESLint 10 dengan aturan inti (no-undef, no-unused-vars, eqeqeq, dll.) | 0 galat |
| Frontend: identifier tak terdefinisi/tak terpakai | `tsc --checkJs` (TS2304/TS6133) | 0 temuan |
| Tes `format.test.js` frontend | dibundel esbuild + shim | 12 lulus |
| Tampilan | Build pratinjau (esbuild + Tailwind 4 mode kompatibel + data seed tiruan), tangkapan layar Playwright 390 px & 1280 px, terang & gelap | Tanpa galat console |
| CSP produksi | Halaman pratinjau disajikan dengan header CSP dari `frontend/vercel.json` | Tanpa pelanggaran CSP |

**Wajib dijalankan tim** sebelum demo: `npm install && npm run lint && npm test && npm run build`, `npm run migrate` ke Supabase (migrasi 006), lalu checklist `DEPLOY.md` §5. Catat hasil aslinya di tabel ini.

## Riwayat sebelumnya

**Aturan pengisian:** hanya hasil yang benar-benar dieksekusi. Lingkungan pembuatan tidak punya jaringan, PostgreSQL, atau browser; paket npm (Express, Jest, Supertest, pg, React, Vite) tidak terpasang. Karena itu:
- **Lulus (shim)** = berkas tes berformat Jest dijalankan dengan shim mini buatan sendiri (`describe/test/expect/jest.mock`) di Node, memakai **DB tiruan dalam memori** (`tests/helpers/fakeDb.js`, bukan PostgreSQL) dan stub `jsonwebtoken`. Total 100 kasus lulus (payrollEngine 24, logic 19, seedGolden 3, attendance.service 13, chatbot 36, auth 5).
- **Lulus (Jest asli, laporan tim)** = dijalankan tim di mesin sendiri dengan `npm test`: **7 suite, 118 tes lulus** (backend; termasuk `tests/api.test.js` dengan Supertest). Jalankan pertama menemukan 1 kegagalan nyata (alamat tidak dikenal membalas 401, bukan 404) dan satu peringatan opsi `express-rate-limit`; keduanya diperbaiki, lalu 118/118 lulus. Hasil frontend (Vitest) belum dilaporkan.
- **Belum dijalankan** = perlu dieksekusi tim di mesin dengan `npm install` (Jest/Supertest asli, PostgreSQL, browser). Jangan dianggap lulus.

| Fitur | Skenario | Hasil diharapkan | Hasil aktual | Lulus/Gagal | Perbaikan & uji ulang |
|---|---|---|---|---|---|
| Presensi masuk | Masuk 08:25:30 pada shift Pagi | `late=25`, AI stub ok | sesuai | Lulus (shim, DB tiruan) | — |
| Presensi | Masuk kedua pada hari yang sama | `ALREADY_CHECKED_IN` | sesuai | Lulus (shim) | — |
| Presensi | Tanpa jadwal / 61 mnt sebelum shift | `NO_SCHEDULE` / `OUTSIDE_CHECKIN_WINDOW` | sesuai | Lulus (shim) | — |
| Presensi | Masuk 08:59 (shift 08:00) / 09:00 | telat 59 menit tercatat / `CHECKIN_CLOSED` | sesuai | Lulus (shim) | — |
| Sesi | Login karyawan di perangkat lain; token lama dipakai | `SESSION_REPLACED` 401; owner tidak dibatasi | sesuai | Lulus (shim) | — |
| Presensi | Masuk dari perangkat berbeda dari presensi sebelumnya | Ditandai `DEVICE_CHANGED`, Perlu ditinjau | sesuai | Lulus (shim) | — |
| Presensi keluar | Keluar sebelum masuk; keluar ganda | `NOT_CHECKED_IN`; `ALREADY_CHECKED_IN` | sesuai | Lulus (shim) | — |
| Shift malam | Pukul 00:10 hari berikutnya, sudah masuk | Tombol keluar tersedia, shift tampil | Audit awal: `canCheckOut=false`, shift kosong (**bug**) | **Gagal → Lulus** | `today()` memakai presensi yang belum keluar; uji ulang lulus (2 kasus) |
| Presensi | Lupa keluar | Tidak menutup hari lain; dapat dikoreksi | Check-out menutup hari yang benar; baris lama menggantung | Lulus (perilaku) | Ditambah penanda "Belum presensi keluar" + koreksi owner (UI belum diuji di browser) |
| Geofence | Presensi ±1,1 km dari titik kedai, geofence menyala | Ditandai `OUTSIDE_GEOFENCE` | sesuai | Lulus (shim) | — |
| Koreksi owner | Buat, ubah, keluar lewat tengah malam, tanpa jadwal, masa depan, bulan terkunci, karyawan tak ada | Sesuai aturan; satu baris per hari | sesuai | Lulus (shim, DB tiruan) | — |
| Login & hak akses | Akun nonaktif membawa token berlaku | 401 `UNAUTHENTICATED` | sesuai (juga setelah dinonaktifkan di tengah sesi) | Lulus (shim) | Celah ditemukan audit → diperbaiki; uji ulang lulus |
| Login & hak akses | Tanpa token, token rusak/kedaluwarsa, karyawan buka endpoint owner, akun nonaktif | 401/403 | sesuai | Lulus (Jest + Supertest asli, laporan tim) | Uji awal menemukan alamat tak dikenal → 401 (seharusnya 404); `authenticate` kini hanya dipasang pada rute terlindungi; 118/118 lulus |
| Rute | Alamat tidak ada | 404 JSON | Awal: 401 (**bug**) | **Gagal → Lulus** | Perbaikan di `routes/staff.js` & `routes/finance.js` |
| Login (manual) | Login owner di lokal, Ringkasan tampil | Berhasil | Dilaporkan tim (tangkapan layar); bukan dijalankan pembuat kode | Lulus (laporan tim) | — |
| Pengajuan | Alasan kosong, nominal negatif, tanggal salah, jenis tak dikenal, bulan salah, pesan chatbot > 500 karakter, aturan bernilai negatif | 400 `VALIDATION_ERROR` pesan Indonesia | sesuai | Lulus (Jest + Supertest asli, laporan tim) | — |
| Pengajuan | Setuju/tolak, kasbon ke bulan terkunci | Status sesuai; `MONTH_LOCKED` | — | **Belum dijalankan** (perlu PostgreSQL) | — |
| Potongan | Tabel denda (20/21/30/31/40/41/60 mnt) | 0/5k/5k/10k/10k/15k/20k (rumus tetap) | sesuai | Lulus (shim) | — |
| Gaji | Kasus emas: telat 25 + 45, izin ditolak, kasbon 200rb, gaji 3jt/25 hari | Potongan 365.000; bersih 2.635.000 | sesuai (mesin) dan sesuai pada data seed (Raka, bulan lalu) | Lulus (shim) | Pembulatan 2 desimal ditambah untuk galat floating-point |
| Gaji | Gaji harian × hari terjadwal (Rp100.000 × 27 hari), 1 alpa | Gaji 2.700.000; potongan 125.000 (100.000 + Rp25.000); bersih 2.575.000; semua bilangan bulat | sesuai | Lulus (shim) | Mengganti model gaji pokok ÷ hari (yang menghasilkan pecahan) |
| Struktur rute | Memuat 12 router dengan express tiruan | Semua handler terdefinisi; 38 rute sinkron dengan OpenAPI | sesuai | Lulus (skrip, express tiruan) | `api.test.js` perlu dijalankan ulang oleh tim setelah refactor controller |
| Gaji | Bulan tanpa data | `hasData=false`, pesan, tanpa error | sesuai | Lulus (shim) | — |
| Gaji | Alpa, sakit disetujui, batas 20 mnt, melebihi gaji, hari belum berlangsung, pending, mode tetap | Sesuai `02_ATURAN_BISNIS` | sesuai | Lulus (shim) | — |
| Gaji | Kunci/buka kunci bulan; karyawan nonaktif tampil | Snapshot tidak berubah | — | **Belum dijalankan** (SQL, perlu PostgreSQL) | — |
| Layanan AI | Wajar; akurasi buruk; lompatan jauh dalam 10 jam; waktu jauh dari jadwal | Tidak ditandai; `LOW_ACCURACY`; `IMPOSSIBLE_SPEED`; `UNUSUAL_TIME` | sesuai | Lulus (shim) | Asumsi jarak awal keliru (Bontang–Jayapura ±2.600 km, bukan 3.900); tes & seed disesuaikan |
| Layanan AI | Layanan remote mati / 422 / input salah | `ai_status=unavailable`, presensi tetap tersimpan, pesan jelas | — | **Belum dijalankan** | — |
| Chatbot (FAQ) | 15 pertanyaan di luar konteks | Semua ditolak | Awal audit: 4 dijawab salah (izin usaha, sakit kepala, pinjam uang bank, lokasi kedai) → setelah perbaikan 15/15 ditolak | **Gagal → Lulus** | Pencocokan berskor + kata kunci bertingkat; uji ulang lulus |
| Chatbot (FAQ) | 14 pertanyaan dalam konteks | Semua dijawab, tepat sasaran (denda, batas kasbon, lupa presensi) | sesuai | Lulus (shim) | — |
| Chatbot | Kuota habis (429) + FAQ cocok / tak cocok | FAQ + pemberitahuan / `CHATBOT_QUOTA` 503 | sesuai (fetch tiruan) | Lulus (shim) | — |
| Chatbot | Lambat (timeout), galat 500, penolakan model | FAQ + pesan lambat / 504 / 503 / `refused` | sesuai (fetch tiruan) | Lulus (shim) | — |
| Chatbot (Gemini asli) | ≥10 pertanyaan di luar konteks; kuota & lambat nyata | Ditolak sopan; pesan jelas | — | **Perlu uji manual** (butuh `GEMINI_API_KEY`) | — |
| Seed & CSV | `npm run export:csv` | CSV data contoh dihasilkan, deterministik | sesuai | Lulus | — |
| Migrasi & seed | `migrate` + `seed` ke PostgreSQL | Tabel & data terisi | Tim melaporkan seed berhasil dan Ringkasan menampilkan data | Lulus (laporan tim, migrasi 001); **002 belum dijalankan** | Jalankan `npm run migrate` |
| Frontend | Sintaks JSX, impor relatif, impor tak terpakai | Tanpa galat | sesuai | Lulus (esbuild + pemindai) | — |
| Frontend | `npm run build`, Vitest, ESLint, tampilan ponsel 390 px, status aksi, akses publik | — | — | **Belum dijalankan** | — |
| Infrastruktur | `docker compose up`, deploy Render/Netlify/Neon | — | — | **Belum dijalankan** | — |
| Penerimaan | Demonstrasi ke owner dan 1–2 karyawan | — | — | **Belum dilakukan** | — |
| Gaji | Alpa diperlakukan sama dengan izin ditolak (harian + Rp25.000); penalti mengikuti aturan | Total potongan alpa = izin ditolak = 145.000 (gaji harian 120.000) | sesuai | Lulus (shim sederhana, hanya mesin) | Aturan diubah dari alpa = harian saja; uji ulang jalankan `npm test` |
| Gaji | Override owner: alpa mengalahkan presensi (145.000), izin/sakit tanpa potongan, override mengalahkan izin ditolak | sesuai tabel | sesuai (mesin) | Lulus (shim sederhana, hanya mesin) | Backend/UI baru (Detail karyawan, jadwal massal, batas kasbon, konfirmasi) belum diuji ke PostgreSQL asli dan browser: jalankan `npm test`, migrasi 004, dan uji manual |


## Tambahan v3 (dijalankan dengan pengganti jest sederhana karena npm offline)
| Fitur | Skenario | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|
| Potongan | telat 59 mnt / 60 mnt | denda 20.000 / alpa (1 hari + 25.000) | sesuai | Lulus (shim) |
| Potongan | izin & sakit disetujui | 1 hari gaji, tanpa denda | sesuai | Lulus (shim) |
| Potongan | presensi tidak valid | alpa | sesuai | Lulus (shim) |
| Gaji | gaji sementara & rincian kasbon | 9 hari × 120.000 − 5.000 − 100.000 | sesuai | Lulus (shim) |
| Presensi | tanpa lokasi | LOCATION_REQUIRED | sesuai | Lulus (shim) |
| Presensi | di luar radius | in_radius=false, jarak > 1000 m, ditandai | sesuai | Lulus (shim) |
| Cetak | 30 baris rincian, wadah ber-scroll & terpotong | semua baris tercetak, sidebar tersembunyi | 30/30 baris, sidebar tidak tercetak | Lulus (PDF uji HTML tiruan) |
| Peta radius | seret penanda, ubah radius | lingkaran mengikuti | Belum diverifikasi — butuh `npm install` + browser | Perlu uji manual |
