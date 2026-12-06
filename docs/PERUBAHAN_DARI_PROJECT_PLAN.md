# Perubahan dari Project Plan (bahan Project Brief)

Daftar hal yang berbeda atau bertambah dibanding Project Plan A26-CS275. Pihak Dicoding menyatakan perubahan boleh dilakukan selama dicatat di Project Brief; tabel ini bisa disalin langsung ke sana.

## Aturan dan fitur

| # | Di Project Plan | Sekarang | Alasan | Status |
|---|---|---|---|---|
| 1 | Potongan: telat bertingkat + Rp25.000 jika izin ditolak | Alpa diperlakukan sama dengan izin ditolak: 1 hari gaji + Rp25.000 | Tidak masuk tanpa kabar tidak boleh lebih ringan daripada izin yang ditolak | Disetujui owner |
| 2 | Gaji bulanan | Gaji per hari kerja: gaji harian × hari terjadwal | Sesuai cara kedai membayar karyawan | Disetujui owner |
| 3 | Ringkasan gaji per karyawan | Ditambah **Rincian karyawan**: tabel harian sebulan dan koreksi status (Hadir/Izin/Sakit/Alpa/Libur) dengan alasan, tercatat di log | Presensi lupa tercatat perlu satu tempat koreksi | Disetujui owner |
| 4 | Jadwal shift dikelola owner | Ditambah **jadwal massal** dan **nonaktifkan shift** | Mengatur per hari terlalu lama | Disetujui owner |
| 5 | Batas kasbon tidak disebut | Batas = hari hadir bulan ini × gaji harian − kasbon aktif | Kasbon selaras dengan gaji yang sudah dihasilkan | Disetujui owner |
| 6 | — | Telat ≥ 60 menit dihitung alpa; presensi tidak valid = alpa | Mencegah "asal presensi" | Disetujui owner |
| 7 | — | Lokasi GPS wajib + radius kedai di peta (di luar radius ditandai, tidak ditolak) | Mengurangi titip absen | Disetujui owner |
| 8 | Izin tanpa batasan tanggal | Izin untuk hari ini/ke depan; sakit sampai 7 hari ke belakang | Mencegah izin untuk hari yang sudah lewat | Disetujui owner |
| 9 | — | Kunci gaji bulanan (snapshot); hanya setelah bulan berakhir | Slip final tidak berubah | Keputusan teknis |
| 10 | — | Peringatan bila denda + kasbon > 50% upah (PP 36/2021 Pasal 65) | Kepatuhan pengupahan | Tambahan v4 |

## Teknologi dan deploy

| # | Di Project Plan | Sekarang | Alasan |
|---|---|---|---|
| 11 | Database Neon | **Supabase** (PostgreSQL) | Keputusan tim; cukup ganti `DATABASE_URL` + sertifikat CA |
| 12 | Render (backend) + Netlify (frontend) | **Vercel** untuk keduanya (dua proyek, satu repo); frontend meneruskan `/api` ke backend | Satu platform, HTTPS otomatis, region Singapura |
| 13 | JWT di browser | Sesi cookie `httpOnly` + perlindungan CSRF | Keamanan (token tidak bisa dicuri lewat XSS) |
| 14 | Tampilan dasar | Desain ulang: motif ubin hitam-putih khas KHP, navigasi bawah untuk owner di ponsel, tabel menjadi kartu di layar kecil, mode gelap | Owner memakai ponsel; tampilan lebih mudah dipindai |

**Tidak berubah:** toleransi 20 menit, denda Rp5.000 per kelipatan 10 menit, kasbon dipotong sekali penuh, di luar scope (lembur, cicilan kasbon, POS, aplikasi native, offline).
