# Panduan Penggunaan Aplikasi Presensi Kedai Hitam Putih

Aplikasi ini dipakai karyawan untuk presensi dan pengajuan, dan dipakai owner untuk memutuskan pengajuan, mengatur jadwal, dan menghitung gaji. Saat mode demo aktif, semua nama dan angka adalah data contoh.

## Untuk karyawan

### Masuk ke aplikasi
1. Buka alamat aplikasi di browser ponsel.
2. Isi **username** dan **kata sandi** dari owner, lalu tekan **Masuk**.
3. Untuk mengganti kata sandi, ketuk lingkaran inisial namamu di kanan atas, lalu pilih **Ganti kata sandi**. Setelah diganti, sesi di perangkat lain otomatis berakhir.
4. Satu akun karyawan hanya aktif di satu perangkat. Jika kamu masuk di ponsel lain, sesi di ponsel sebelumnya berakhir. Jika kamu tidak merasa masuk di perangkat lain, segera ganti kata sandi dan beri tahu owner.
5. Lupa kata sandi? Minta owner mengatur ulang.

### Presensi masuk dan keluar
1. Buka menu **Beranda**. Jam WITA dan shift hari ini tampil di bagian atas.
2. Tekan tombol besar **Presensi Masuk**. Tombol aktif mulai 60 menit sebelum shift dimulai sampai 60 menit setelah shift dimulai. Lewat dari itu presensi masuk ditutup dan hari itu dihitung alpa; jika ada alasan, hubungi owner.
3. **Lokasi (GPS) wajib aktif.** Izinkan akses lokasi saat diminta. Tanpa lokasi, presensi tidak bisa dicatat.
4. Setelah selesai bekerja, tekan **Presensi Keluar** di halaman yang sama.
5. Presensi ganda ditolak. Jika tidak ada jadwal atau di luar jam presensi, aplikasi menampilkan penjelasannya.

### Keterlambatan dan denda
- Telat sampai 20 menit tidak didenda (toleransi).
- Setelah toleransi, denda Rp5.000 untuk setiap kelipatan 10 menit, dibulatkan ke atas. Contoh: telat 31 menit didenda Rp10.000.
- Telat 60 menit atau lebih dihitung **alpa**. Karena itu presensi masuk ditutup tepat 60 menit setelah shift dimulai.
- Nilai-nilai ini ditetapkan owner di menu Pengaturan Aturan.

### Mengajukan izin, sakit, atau kasbon
1. Buka menu **Pengajuan**, lalu tekan **Ajukan baru**.
2. Pilih jenis pengajuan: **Izin**, **Sakit**, atau **Kasbon**.
3. Untuk izin dan sakit, isi tanggal mulai dan selesai. Izin diajukan untuk hari ini atau setelahnya. Sakit bisa diajukan sampai 7 hari ke belakang.
4. Untuk kasbon, isi nominal. Batas kasbon = hari yang sudah kamu hadiri bulan ini × gaji harianmu, dikurangi kasbon yang masih aktif. Batas yang berlaku tampil di formulir.
5. Isi alasan, lalu tekan **Kirim pengajuan**.
6. Pantau status di menu Pengajuan: **Menunggu**, **Disetujui**, atau **Ditolak** beserta catatan owner. Pengajuan yang masih menunggu bisa **Dibatalkan**.

### Akibat pengajuan pada gaji
- Izin atau sakit yang **disetujui**: potong 1 hari gaji, tanpa denda (tidak masuk berarti tidak digaji).
- Izin yang **ditolak**: dihitung alpa, potong 1 hari gaji ditambah denda Rp25.000.
- Kasbon yang **disetujui**: dipotong sekali penuh pada bulan yang dipilih owner, dan tampil di slip beserta alasannya.

### Riwayat dan slip gaji
1. Menu **Riwayat** punya dua tab: **Presensi** (riwayat per bulan) dan **Jadwal** (shift bulananmu).
2. Jika muncul tanda **Belum presensi keluar**, hubungi owner untuk dikoreksi.
3. Menu **Slip** menampilkan rekap kehadiran, potongan, kasbon, gaji yang sudah menjadi hakmu, dan proyeksi gaji bersih akhir bulan.
4. Tekan **Cetak / simpan PDF** untuk menyimpan slip.

### Lupa presensi atau ponsel bermasalah
Hubungi owner. Owner bisa mengoreksi presensimu dengan alasan, dan koreksinya diberi tanda "Dikoreksi owner".

### Shift malam
Untuk shift yang berakhir lewat tengah malam, tombol **Presensi Keluar** tetap muncul setelah pukul 00:00. Presensi keluar bisa dilakukan sampai 4 jam setelah shift selesai; lewat dari itu, minta owner mengisi jam keluarmu.

### Bantuan
Tekan tombol bulat di kanan bawah untuk bertanya kepada chatbot. Chatbot hanya menjawab seputar cara memakai aplikasi.

## Untuk owner

### Ringkasan
Menu **Ringkasan** menampilkan pengajuan yang perlu diputuskan, siapa yang sudah masuk hari ini, presensi yang perlu ditinjau, potongan bulan ini, grafik kehadiran 7 hari, dan proyeksi gaji per karyawan. Ketuk kotak angka untuk membuka halaman terkait. Di ponsel, menu utama ada di bagian bawah layar; menu lain ada di **Lainnya**.

### Mengonfirmasi pengajuan
1. Buka menu **Konfirmasi**. Angka merah di menu menunjukkan jumlah pengajuan yang menunggu.
2. Tekan **Setujui** atau **Tolak**. Aplikasi menjelaskan akibatnya pada gaji sebelum keputusan disimpan.
3. Untuk kasbon yang disetujui, pilih bulan pemotongan gaji.
4. Pengajuan untuk bulan yang gajinya sudah dikunci tidak bisa diputuskan sampai kuncinya dibuka.

### Karyawan dan jadwal
1. Menu **Karyawan & Jadwal**, tab **Karyawan**: tambah, ubah, atau nonaktifkan karyawan. Gaji bulan = gaji harian × jumlah hari terjadwal.
2. Mengatur ulang kata sandi karyawan otomatis mengakhiri sesinya di semua perangkat.
3. Tab **Jadwal shift**: pilih bulan, atur shift tiap karyawan per tanggal, lalu tekan **Simpan perubahan**. Di ponsel, geser tabel ke samping.
4. Shift bisa ditambah lewat **Tambah shift**, diubah lewat ikon pensil, atau dinonaktifkan. Menonaktifkan shift mengosongkan jadwal shift itu mulai hari ini; riwayat tetap aman.

### Mengatur jadwal secara massal
Di tab **Jadwal shift**, tombol **Atur jadwal massal** mengisi banyak hari dan karyawan sekaligus: pilih karyawan, rentang tanggal (sisa pekan ini, pekan depan, sisa bulan ini, bulan depan, atau tanggal sendiri), hari dalam pekan, lalu shift atau **Libur**. Hanya berlaku mulai hari ini. Setiap perubahan meminta konfirmasi.

### Presensi dan penandaan janggal
1. Menu **Presensi** menampilkan seluruh presensi per bulan. Centang **Hanya yang perlu ditinjau** untuk menyaring.
2. **Perlu ditinjau** berarti presensi tampak janggal: akurasi GPS buruk, lokasi berpindah terlalu cepat, di luar radius kedai, wajah di foto selfie tidak cocok dengan akun (bila verifikasi wajah dinyalakan), atau dilakukan dari **perangkat berbeda** dari biasanya (bisa karena ganti ponsel, bisa karena akun dipakai orang lain). Penandaan ini perkiraan, bukan bukti pasti.
3. **Valid** berarti presensi diakui dan dihitung seperti biasa. **Tidak valid** berarti hari itu dihitung alpa. Keputusan bisa diubah selama gaji bulan itu belum dikunci.
4. **Belum dianalisis** berarti layanan analisis sedang tidak tersedia. Presensi tetap tersimpan dan bisa dianalisis ulang.

### Rincian karyawan dan koreksi status harian
Buka lewat tombol **Rincian** di menu Karyawan & Jadwal atau Gaji, atau tombol **Koreksi** di menu Presensi. Daftar satu bulan menampilkan shift, jam masuk dan keluar, status, dan potongan per hari.
1. Ubah status lewat pilihan **Hadir, Izin, Sakit, Alpa, Libur** atau ikon pensil.
2. Untuk **Hadir**, isi jam masuk (dan jam keluar bila ada). Status **Terlambat** muncul otomatis dari jam masuk.
3. Alasan wajib diisi. Perubahan tercatat di log.
4. Tanggal setelah hari ini terkunci sampai harinya tiba. Bulan yang gajinya sudah dikunci juga tidak bisa diubah.
5. **Alpa** dipotong 1 hari gaji + denda alpa. **Izin/Sakit** dipotong 1 hari gaji tanpa denda. **Libur** menghapus jadwal hari itu (tidak dibayar).

### Gaji dan slip
1. Menu **Gaji** menampilkan ringkasan per karyawan untuk bulan yang dipilih.
2. Tekan **Slip** untuk slip yang bisa dicetak, atau **Rincian** untuk daftar harian yang bisa dikoreksi.
3. Setelah bulan berakhir dan semua koreksi selesai, tekan **Kunci gaji**. Angka bulan itu dibekukan: perubahan aturan, jadwal, atau gaji harian tidak lagi mengubah slipnya. **Buka kunci** menghitung ulang dari data terbaru.
4. Jika potongan melebihi gaji, aplikasi memberi peringatan dan gaji bersih ditampilkan Rp0.

### Pengaturan aturan
Menu **Pengaturan Aturan** mengatur toleransi, kelipatan, denda keterlambatan, batas telat menjadi alpa, denda alpa, dan kapan presensi dibuka. Kotak **Coba hitung denda** membantu memeriksa hasil sebelum disimpan. Di bagian bawah ada peta area kedai: geser penanda atau ketuk peta untuk menentukan titik, atur radius, atau tekan **Pakai lokasi saya sekarang**, lalu simpan. Presensi di luar radius hanya ditandai untuk ditinjau, tidak ditolak.

**Verifikasi wajah (eksperimental)** bisa dinyalakan di menu yang sama lewat kotak **Aktifkan saat presensi masuk**. Setelah menyala, karyawan yang dikenali model diminta foto selfie dari kamera depan sebelum presensi masuk. Foto dicocokkan dengan akunnya lalu dibuang, tidak disimpan. Bila wajah tidak cocok, tidak terdeteksi, atau karyawan memilih presensi tanpa foto, presensi tetap tercatat dan hanya ditandai **Perlu ditinjau**; alasannya tampil di menu Presensi. Bila layanan AI sedang mati, presensi tetap tercatat dan tidak ditandai. Akun yang belum dikenali model tidak diminta foto. Saklar ini mati secara bawaan.

### Dasbor dan ekspor data
Menu **Dasbor & Ekspor** menampilkan dasbor analitik dari tim Data Science (bila sudah tersambung) dan tombol unduh CSV bulanan untuk presensi, pengajuan, dan gaji.
