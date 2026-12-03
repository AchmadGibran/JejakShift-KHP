# Keputusan Desain

**Identitas "Hitam Putih":** hitam #000, putih #fff, abu netral; satu aksen hijau kopi (#2d6a4f) hanya untuk aksi utama (tombol Presensi, Kirim, Setujui) dan status berhasil. Peringatan memakai kuning tua, galat merah.

| Keputusan | Alasan |
|---|---|
| Tipografi Inter, judul tebal dengan jarak huruf rapat | Terbaca jelas di ponsel dengan kontras tinggi; kepribadian datang dari skala dan bobot, bukan dekorasi |
| Beranda karyawan: jam WITA sangat besar di blok hitam, lalu satu tombol Presensi setinggi ±88 px | Tindakan utama harian harus tidak mungkin terlewat dan mudah dijangkau jempol |
| Navigasi bawah 5 item (Beranda, Riwayat, Pengajuan, Slip, Bantuan) | Pola yang dikenal pengguna ponsel; target sentuh ≥ 44 px |
| Owner: sidebar di desktop, laci menu di ponsel | Owner mengelola data padat di desktop tetapi juga membuka dari ponsel |
| Status aksi: tombol "Memproses…" + nonaktif, toast sukses/gagal, pesan galat spesifik | Memenuhi indikator status jelas; mencegah klik ganda |
| Layar "Menyiapkan server… (30–60 detik)" | Hosting gratis dapat tidur saat pertama dibuka |
| Penandaan AI berlabel "heuristik" dan "Perlu ditinjau", keputusan di tangan owner | Mencegah salah tuduh; bukan deteksi fake GPS pasti |
| Label DATA CONTOH (banner, slip, login) saat `DEMO_MODE=true` | Prototype tidak boleh dikira data asli |
| Slip: CSS cetak A4, hanya `.print-area` yang dicetak | "Simpan sebagai PDF" tanpa dependensi |
| Aksesibilitas: `lang="id"`, label form, fokus terlihat, kontras AA, `prefers-reduced-motion` | Sesuai `04_DESAIN_DAN_UX` |

| Pemilih bulan: dua pilihan (bulan, tahun) | `input type=month` tidak didukung Safari desktop |
| Ringkasan owner rata kiri + grafik pola kehadiran 7 hari | Menghindari ruang kosong besar di layar lebar; memenuhi "pola kehadiran" pada alur utama tanpa bergantung dasbor eksternal |
| Kartu "Potongan bulan ini" menampilkan total gaji pokok sebagai pembanding, gaji bersih diberi label estimasi | Di awal bulan angka bersih = gaji pokok dan bisa disalahartikan final |
| Tab Presensi / Jadwal di Riwayat karyawan | Karyawan perlu melihat shift bulanannya tanpa menambah menu navigasi |

Mockup low-fi 6 layar: `docs/mockup/index.html`.
