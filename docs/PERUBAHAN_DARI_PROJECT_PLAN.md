# Perubahan dari Project Plan (bahan Project Brief)

Dokumen ini mencatat hal yang berbeda atau bertambah dibanding Project Plan A26-CS275. Semuanya masih **usulan tim dan perlu dikonfirmasi owner** sebelum demonstrasi, kecuali disebut lain.

| # | Di Project Plan | Sekarang | Alasan | Status |
|---|---|---|---|---|
| 1 | Potongan: telat bertingkat + Rp25.000 jika izin ditolak | **Alpa diperlakukan sama dengan izin ditolak**: gaji harian + Rp25.000 (sebelumnya alpa hanya gaji harian) | Adil: tidak masuk tanpa kabar tidak boleh lebih ringan daripada izin yang ditolak | Usulan, konfirmasi owner |
| 2 | Ringkasan gaji per karyawan; owner mengonfirmasi izin/sakit/kasbon | Ditambah **halaman Detail karyawan**: tabel harian sebulan (jam masuk/keluar, status, potongan) dan **koreksi status** Hadir/Izin/Sakit/Alpa/Libur oleh owner dengan alasan, tercatat di log. Tanggal setelah hari ini dan bulan terkunci tidak bisa diubah | Presensi lupa tercatat dan koreksi perlu satu tempat yang jelas | Tambahan fitur wajib (koreksi presensi) |
| 3 | Jadwal shift dikelola owner | Ditambah **pengaturan jadwal massal** (karyawan × rentang tanggal × hari) dan **nonaktifkan shift** yang mengosongkan jadwal mendatang; data contoh memakai 2 shift: Pagi 08:00–16:00, Malam 16:00–01:00 | Menyetel hari per hari terlalu lama | Usulan |
| 4 | Potongan kasbon; batas kasbon tidak disebut (sebelumnya batas tetap Rp1.000.000 per pengajuan sebagai asumsi tim) | **Batas kasbon = (hari hadir bulan ini × gaji harian) − kasbon aktif**; aturan angka tetap dihapus | Kasbon selaras dengan gaji yang sudah dihasilkan | Usulan, konfirmasi owner |
| 5 | Tanda berhasil/gagal/proses | Ditambah **dialog konfirmasi** untuk tindakan penting dan ikon/warna tombol sesuai fungsi; tema visual baru | Mencegah salah tekan; tampilan lebih profesional | Perbaikan UX |
| 6 | Karyawan mengajukan izin tanpa batasan tanggal lampau | Izin hanya untuk hari ini dan setelahnya; sakit sampai 7 hari ke belakang; tanggal lampau dikoreksi owner lewat Detail karyawan | Mencegah pengajuan izin untuk hari yang sudah lewat | Keputusan teknis |
| 7 | Status "Terlambat" | Bukan pilihan manual: otomatis dari jam masuk (toleransi 20 menit); mengubahnya lewat Hadir + jam masuk | Denda bergantung pada menit keterlambatan | Keputusan teknis |

**Tidak berubah:** aturan telat (toleransi 20 menit, Rp5.000 per kelipatan 10 menit), kasbon dipotong sekali penuh, di luar scope (lembur, cicilan, POS, aplikasi native, offline), prototype untuk demonstrasi bukan operasional.

**Belum terbukti pada versi ini:** deploy publik, migrasi 002–004 pada PostgreSQL asli, `npm test`/`npm run build` frontend, Gemini asli, layanan model AI remote, dasbor Streamlit, tampilan di ponsel nyata, dan demonstrasi ke owner.
