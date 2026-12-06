# Analisis Aturan, Keamanan, dan Kelayakan Jangka Panjang

Kajian ini menilai apakah aplikasi masuk akal dipakai kedai sungguhan dalam jangka panjang. Aturan di `ATURAN.md` sudah disetujui owner dan **tidak diubah**; bagian ini memberi catatan agar owner memutuskan dengan informasi lengkap. Catatan hukum bukan nasihat hukum; untuk kepastian, konsultasikan dengan Disnaker setempat atau konsultan ketenagakerjaan.

## 1. Aturan bisnis

### Sudah kuat
- **Gaji harian × hari terjadwal**: transparan, semua angka bulat, mudah dicek karyawan dari slip.
- **Satu sumber kebenaran**: gaji dihitung langsung dari data presensi/pengajuan, lalu **dibekukan** saat bulan dikunci (snapshot). Angka bulan lalu tidak berubah walau aturan diubah.
- **Jejak audit**: semua koreksi owner wajib beralasan dan tercatat di `audit_log`; presensi manual diberi tanda.
- **Tidak ada keputusan sepihak oleh mesin**: penandaan GPS hanya "perlu ditinjau", owner yang memutuskan.

### Perlu diperhatikan owner

| # | Hal | Kenapa penting | Saran (tidak diterapkan tanpa persetujuan owner) |
|---|---|---|---|
| A1 | **Total pemotongan bisa > 50% upah** | PP 36/2021 Pasal 65 membatasi jumlah keseluruhan pemotongan upah (denda, ganti rugi, uang muka upah/kasbon) paling banyak 50% dari setiap pembayaran upah. Aplikasi saat ini membolehkan potongan sampai gaji bersih Rp0. | **Sudah ditambahkan peringatan** di menu Gaji dan slip bila denda + kasbon > 50% upah bulan itu. Ke depan: sisa kasbon otomatis dipindah ke bulan berikutnya (butuh fitur cicilan). |
| A2 | **Sakit disetujui tetap dipotong 1 hari** | Prinsip *no work no pay* (UU 13/2003 Pasal 93 ayat 1) punya pengecualian: pekerja yang sakit **dengan surat keterangan dokter** tetap berhak atas upah (Pasal 93 ayat 2–3). Sakit tanpa surat dokter boleh tidak dibayar. | Tambah kolom "ada surat dokter" + unggah foto surat; sakit dengan surat dokter tidak dipotong. |
| A3 | **Denda harus tertulis** | Denda dan potongan hanya sah bila diatur dalam perjanjian kerja/peraturan perusahaan. | Cetak `ATURAN.md` bagian A sebagai lampiran perjanjian kerja dan minta tanda tangan karyawan. |
| A4 | **Batas kasbon belum dikurangi denda** | Batas = hari hadir × gaji harian − kasbon aktif. Karyawan yang banyak didenda bisa mengambil kasbon melebihi gaji yang akhirnya diterima. | Kurangi batas dengan denda yang sudah terjadi bulan itu (perubahan satu baris di `kasbonAllowance`). |
| A5 | **Tanpa lembur & libur nasional** | Shift malam 16:00–01:00 = 9 jam. Tanpa pencatatan lembur/hari libur nasional, rekap belum lengkap untuk karyawan tetap. | Fitur lanjutan: tandai hari libur nasional & lembur. |
| A6 | **Kunci gaji hanya setelah bulan berakhir** | Mencegah presensi tanggal terakhir tertinggal dari slip final. | Bayar gaji setelah tanggal 1 lalu kunci, atau buka kunci bila perlu koreksi. |
| A7 | **Koordinat GPS bisa dipalsukan** | Lokasi dikirim dari ponsel; aplikasi fake-GPS bisa mengakalinya. | Sudah ada mitigasi: penandaan akurasi/kecepatan/radius + tinjauan owner. Tambahan murah: foto selfie saat presensi, atau presensi hanya dari Wi-Fi kedai. |

## 2. Keamanan (diaudit dan diperbaiki pada versi ini)

### Diperbaiki
| Area | Sebelum | Sesudah |
|---|---|---|
| Penyimpanan sesi | JWT di `localStorage` (bisa dicuri lewat XSS) | Cookie `httpOnly` + `Secure` + `SameSite=Strict`, path `/api`; tidak bisa dibaca JavaScript |
| CSRF | — | Permintaan yang mengubah data lewat cookie wajib membawa `X-Requested-With`; ditambah SameSite=Strict dan CORS ketat |
| Ganti kata sandi | Token lama tetap berlaku sampai 8 jam | `password_changed_at`: semua sesi lama langsung tidak berlaku (berlaku juga saat owner mengatur ulang sandi karyawan) |
| Rate limit di serverless | Hitungan di memori, tidak dibagi antar-instans | Disimpan di PostgreSQL (`rate_limits`) di produksi; login dibatasi per IP + username |
| Database Supabase | — | TLS dengan verifikasi CA; RLS aktif di semua tabel + akses `anon`/`authenticated` dicabut (Data API tertutup) |
| Header frontend | CSP mode "Report-Only" | CSP **ditegakkan** + HSTS, `X-Frame-Options: DENY`, `Permissions-Policy` |
| Konsistensi bulan terkunci | Beberapa jalur masih bisa mengubah bulan terkunci (keputusan izin, jadwal per sel, pengajuan izin) | Semua jalur ditolak `MONTH_LOCKED` |
| Kasbon ganda bersamaan | Dua pengajuan serentak bisa sama-sama lolos batas | Dikunci per karyawan (`pg_advisory_xact_lock`) |
| Migrasi | Tanpa transaksi, bisa setengah jadi | Satu transaksi per berkas + kunci advisory |
| Model chatbot | `gemini-2.0-flash` (sudah dimatikan Google 1 Juni 2026, chatbot selalu jatuh ke FAQ) | `gemini-3.5-flash`, bisa diganti lewat `GEMINI_MODEL` |
| Username kembar bersamaan | Galat 500 | Ditangani sebagai galat validasi |

### Sudah baik sejak awal (dipertahankan)
bcrypt + hash tiruan (anti user-enumeration), JWT dikunci HS256, rahasia produksi ≥ 32 karakter, Joi `stripUnknown`, semua query berparameter (tanpa SQL injection), peran & status akun dicek di DB setiap permintaan, CSV anti formula-injection, galat tanpa stack trace, Swagger mati di produksi, kunci Gemini hanya di server, `Cache-Control: no-store` untuk data gaji.

### Masih terbuka (risiko diterima untuk skala UMKM)
- Belum ada 2FA untuk owner; gunakan kata sandi panjang dan unik.
- Belum ada fitur "lupa kata sandi" mandiri (owner yang mengatur ulang).
- Backup Supabase gratis terbatas; lakukan ekspor bulanan (lihat `DEPLOY.md`).
- `npm audit` dijalankan di CI; perbarui dependensi tiap ada peringatan tinggi.
- Lihat checklist uji pasca-deploy di `DEPLOY.md` §5.

## 3. Kelayakan teknis jangka panjang
- **Skala**: 5–20 karyawan → ribuan baris per tahun; PostgreSQL dan paket gratis lebih dari cukup. Indeks untuk kueri bulanan ditambahkan di migrasi 006.
- **Biaya**: Vercel Hobby + Supabase Free = Rp0. Catatan: Vercel Hobby ditujukan untuk penggunaan non-komersial; bila dipakai rutin oleh usaha, pertimbangkan paket Pro atau server kecil (Docker Compose sudah tersedia).
- **Proyek Supabase gratis dijeda bila tidak aktif lama**; presensi harian membuatnya tetap aktif.
- **Perawatan kode**: struktur `routes → controllers → services → db` konsisten, logika gaji fungsi murni dengan tes. Menambah aturan baru cukup di `payrollEngine.js` + tes.
