# Panduan Penggunaan Aplikasi Presensi Kedai Hitam Putih

Aplikasi ini adalah prototype untuk demonstrasi. Seluruh data yang tampil adalah **DATA CONTOH**.

## Untuk karyawan

### Masuk ke aplikasi
1. Buka alamat aplikasi di browser ponsel.
2. Isi **username** dan **kata sandi** dari owner, lalu tekan **Masuk**.
3. Kata sandi dapat diganti lewat ikon kunci di bagian atas layar.

### Presensi masuk dan keluar
1. Buka menu **Beranda**. Jam WITA dan shift hari ini tampil di bagian atas.
2. Tekan tombol besar **Presensi Masuk**. Tombol aktif mulai 60 menit sebelum shift dimulai sampai shift selesai.
3. **Lokasi (GPS) wajib aktif.** Izinkan akses lokasi saat diminta. Tanpa lokasi, presensi tidak bisa dicatat karena jarak ke kedai tidak dapat diperiksa.
4. Terlambat 60 menit atau lebih (sudah termasuk toleransi 20 menit) dicatat **alpa**, walau presensi tetap tersimpan.
4. Setelah selesai bekerja, tekan **Presensi Keluar** di halaman yang sama.
5. Presensi ganda ditolak. Jika tidak ada jadwal atau di luar jam presensi, aplikasi menampilkan pesan penjelasan.

### Keterlambatan dan denda
- Toleransi keterlambatan 20 menit tanpa denda.
- Setelah toleransi, denda Rp5.000 untuk setiap kelipatan 10 menit.
- Nilai ini dapat diubah owner di menu Pengaturan Aturan.

### Mengajukan izin, sakit, atau kasbon
1. Buka menu **Pengajuan**, lalu tekan **Ajukan baru**.
2. Pilih jenis pengajuan: **Izin**, **Sakit**, atau **Kasbon**.
3. Untuk izin dan sakit, isi tanggal mulai dan selesai. Izin diajukan untuk hari ini atau setelahnya. Sakit dapat diajukan sampai 7 hari ke belakang.
4. Untuk kasbon, isi nominal. Batas kasbon = jumlah hari yang sudah kamu hadiri bulan ini × gaji harianmu, dikurangi kasbon yang masih aktif (contoh: hadir 5 hari × Rp100.000 = batas Rp500.000). Batas yang berlaku tampil di formulir. Kasbon yang disetujui dipotong sekali penuh dari gaji.
5. Isi alasan, lalu tekan **Kirim pengajuan**.
6. Pantau status di menu Pengajuan: **Menunggu**, **Disetujui**, atau **Ditolak** beserta catatan owner. Pengajuan yang masih menunggu dapat **Dibatalkan**.
7. Izin atau sakit yang **disetujui** tetap dipotong 1 hari gaji (tidak masuk = tidak digaji), tanpa denda. Izin yang **ditolak** dihitung alpa: potong 1 hari gaji ditambah denda Rp25.000.
8. Kasbon yang disetujui tampil di slip lengkap dengan alasan pengajuan sebagai bukti.

### Riwayat dan slip gaji
1. Menu **Riwayat** punya dua tab: **Presensi** (riwayat per bulan) dan **Jadwal** (shift bulananmu).
1. Jika muncul tanda **Belum presensi keluar**, hubungi owner untuk dikoreksi.
2. Menu **Slip** menampilkan rekap kehadiran, denda, potongan, kasbon beserta alasannya, **gaji sementara yang sudah menjadi hakmu** (hari hadir sejauh ini), dan proyeksi gaji bersih akhir bulan.
3. Tekan **Cetak / Simpan PDF** untuk menyimpan slip.
4. Bulan tanpa data menampilkan pesan "Belum ada data untuk bulan ini".

### Lupa presensi atau ponsel bermasalah
Hubungi owner. Owner dapat mengoreksi presensimu (dengan alasan), dan koreksinya diberi tanda "Dikoreksi owner".

### Shift malam
Untuk shift yang berakhir tengah malam, tombol **Presensi Keluar** tetap muncul setelah lewat pukul 00:00.

### Bantuan
Tekan tombol bulat di pojok kanan bawah untuk bertanya kepada chatbot. Chatbot hanya menjawab seputar cara memakai aplikasi.

## Untuk owner

### Ringkasan
Menu **Ringkasan** menampilkan jumlah pengajuan yang perlu dikonfirmasi, presensi hari ini, presensi yang perlu ditinjau, dan ringkasan gaji bulan berjalan.

### Mengonfirmasi pengajuan
1. Buka menu **Konfirmasi**. Pengajuan yang menunggu tampil paling atas.
2. Tekan **Setujui** atau **Tolak**, tambahkan catatan jika perlu.
3. Untuk kasbon yang disetujui, pilih bulan pemotongan gaji.

### Karyawan dan jadwal
1. Menu **Karyawan & Jadwal** tab **Karyawan**: tambah, ubah, atau nonaktifkan karyawan (nama, username, gaji harian — gaji bulan = gaji harian × jumlah hari terjadwal).
2. Tab **Jadwal shift**: pilih bulan, atur shift tiap karyawan per tanggal, lalu tekan **Simpan perubahan**.
3. Shift dapat ditambah atau diubah lewat tombol **Tambah shift** atau dengan menekan nama shift.

### Mengatur jadwal secara massal
Di tab **Jadwal shift**, tombol **Atur jadwal massal** mengisi banyak hari dan karyawan sekaligus: pilih karyawan (semua atau tertentu), rentang tanggal (sisa pekan ini, pekan depan, sisa bulan ini, bulan depan, atau kustom), hari dalam pekan, lalu shift (Pagi atau Malam) atau **Libur – kosongkan jadwal**. Hanya berlaku mulai hari ini. Menghapus shift: tombol **Nonaktifkan** pada shift mengosongkan jadwal shift itu mulai hari ini untuk semua karyawan sekaligus; riwayat tetap aman. Setiap perubahan meminta konfirmasi.

### Presensi dan penandaan mencurigakan
1. Menu **Presensi** menampilkan seluruh presensi per bulan.
2. Lencana **Perlu ditinjau** berarti pola presensi tidak wajar (akurasi lokasi, perpindahan lokasi terlalu cepat, atau waktu jauh dari jadwal).
3. Penandaan bersifat **heuristik**, bukan deteksi fake GPS yang pasti. Tandai **Valid** atau **Tidak valid** sesuai penilaian owner.
4. **Valid** = presensi diakui, hari dihitung hadir/terlambat seperti biasa. **Tidak valid** = presensi tidak diakui, hari itu dihitung **alpa** (potong 1 hari gaji + denda alpa) dan gaji langsung dihitung ulang. Keputusan bisa diubah selama gaji bulan itu belum dikunci.
4. Status **Belum dianalisis** berarti layanan analisis sedang tidak tersedia. Presensi tetap tersimpan dan dapat dianalisis ulang.

### Detail karyawan dan koreksi status harian
Di **Karyawan & Jadwal**, tekan **Detail** pada karyawan (atau **Koreksi** di halaman Presensi, atau **Rincian** di halaman Gaji). Tabel satu bulan menampilkan shift, jam masuk dan keluar, status, potongan harian, denda telat, penalti, dan total potongan per hari, beserta jumlah bulan itu dan gaji bersih.
1. Ubah status lewat daftar pilihan: **Hadir, Izin, Sakit, Alpa, Libur**. Tombol pensil membuka jendela yang sama.
2. Untuk **Hadir**, isi jam masuk (dan jam keluar bila ada). **Terlambat** muncul otomatis bila jam masuk melewati toleransi.
3. Alasan wajib diisi, lalu aplikasi meminta konfirmasi sebelum menyimpan. Perubahan tercatat di log.
4. Tanggal setelah hari ini **terkunci** sampai harinya tiba. Bulan yang gajinya sudah dikunci juga tidak bisa diubah (buka kunci dulu di menu Gaji).
5. **Alpa** dipotong 1 hari gaji + denda alpa. **Izin/Sakit** dipotong 1 hari gaji tanpa denda. **Libur** menghapus jadwal hari itu (tidak dibayar).

### Gaji dan slip
1. Menu **Gaji** menampilkan ringkasan per karyawan untuk bulan yang dipilih.
2. Klik baris karyawan untuk melihat rincian harian dan slip yang dapat dicetak.
3. Tombol **Kunci gaji bulan ini** membekukan angka bulan yang sudah berakhir: aturan, jadwal, atau gaji pokok yang diubah kemudian tidak mengubah slip bulan itu. **Buka kunci** menghitung ulang dari data terbaru. Kasbon tidak bisa dipotongkan ke bulan yang terkunci.
4. Jika potongan melebihi gaji pokok, aplikasi memberi peringatan dan gaji bersih ditampilkan Rp0.

### Pengaturan aturan
Menu **Pengaturan Aturan** mengubah toleransi, kelipatan, denda keterlambatan, batas telat menjadi alpa (60 menit), dan denda alpa. Rumusnya tetap: denda telat = ceil((telat − toleransi) ÷ kelipatan) × denda. Batas kasbon dihitung otomatis dari hari hadir, tidak perlu diatur. Nilai berlabel "Asumsi tim" perlu dikonfirmasi owner. Di bagian bawah ada peta area kedai (geofence): geser penanda atau klik peta untuk menentukan titik, atur radius dengan penggeser (lingkaran ikut berubah), atau tekan **Pakai lokasi saya sekarang**, lalu simpan. Presensi di luar radius hanya ditandai "Di luar area kedai" untuk ditinjau, tidak ditolak.
Kotak **Coba hitung denda** membantu memeriksa hasil sebelum disimpan.

### Dasbor
Menu **Dasbor** menampilkan dasbor analitik interaktif. Unduh CSV bulanan (presensi, pengajuan, gaji) di halaman yang sama untuk memperbarui data dasbor.
