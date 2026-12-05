# Sistem desain — Kedai Hitam Putih

Acuan visual untuk frontend dan prototipe SVG (M01–M06, D01–D15, versi terang dan gelap). Sumber identitas: logo KHP (huruf geometris tipis, hitam putih, "Since 2015"). Perubahan desain dimulai dari dokumen ini dan SRS, lalu prototipe, lalu kode.

## Referensi dan yang diambil
- **Linear (refresh 2026):** prinsip "jangan bersaing memperebutkan perhatian yang belum didapat": menu samping dibuat redup, item tidak aktif lebih rendah kontrasnya, garis pemisah dikurangi. Dipakai pada sidebar owner dan pengelompokan menu.
- **Vercel Geist:** dua tingkat latar (halaman dan panel), skala abu untuk latar komponen, garis, dan teks; tombol utama terbalik di mode gelap (latar terang, teks gelap). Dipakai pada token warna dan tombol utama.
- Bukan tiruan: tidak memakai gradasi, kaca buram, atau font mereka. Ciri khas milik sendiri ada di bagian "Penggaris shift".

## Prinsip
1. Hitam dan putih adalah identitas; warna lain hanya menandai status atau jenis tindakan.
2. Satu unsur khas: **penggaris shift** (lihat bawah), ditambah wordmark KHP dan angka besar bergoresan tipis. Sisanya datar dan tenang.
3. Tanpa gradasi, tanpa bayangan kartu, tanpa label huruf kapital (kecuali "Since 2015" pada logo), tanpa ikon dekoratif.
4. Radius bertingkat: kontrol 6 px, panel 10 px, dialog dan lembar bawah 14 px.
5. Teks minimal 12 px; kontras teks minimal 4,5:1; batas kolom isian minimal 3:1; target sentuh minimal 44 px; fokus terlihat; gerak dikurangi bila diminta.

## Token (variabel CSS di `frontend/src/index.css`, dipetakan di `tailwind.config.js`)
| Token | Terang | Gelap |
|---|---|---|
| ink (teks dan tombol utama) | #000000 | #EDEDED |
| paper (panel) | #FFFFFF | #111111 |
| wash (latar halaman) | #F3F3F3 | #0A0A0A |
| line (garis) | #DCDCDC | #2A2A2A |
| mute (teks sekunder) | #5F5F5F | #A0A0A0 |
| chrome (sidebar, panel hero, navigasi bawah) | #000000 | #000000 |
| sukses / on-sukses | #0F7B4F / putih | #34D399 / #03261A |
| ubah-info / on-info | #1D4ED8 / putih | #60A5FA / #04142D |
| perhatian / on-perhatian | #8F5200 / putih | #FBBF24 / #281A00 |
| bahaya / on-bahaya | #B42318 / putih | #F87171 / #2D0606 |
Warna muda untuk latar status ada pasangan di kedua mode. Semua pasangan teks dan latar lolos 4,5:1 di dua mode (terendah 4,52:1 untuk batas kolom isian gelap; kolom isian memakai batas `mute` 75% agar minimal 3:1).

Huruf: Jost 300/500 untuk judul dan angka (kelas `numeral`), Figtree 400–700 untuk isi. Hanya 6 bobot dimuat.

## Mode gelap
Tombol bulan/matahari di header (dan halaman masuk). Awal mengikuti pilihan tersimpan (`khp-theme` di localStorage) atau pengaturan sistem; skrip kecil di `index.html` memasang kelas `dark` sebelum halaman digambar agar tidak berkedip. Cetak slip selalu terang. Kode: `lib/theme.jsx`, `components/ThemeToggle.jsx`.

## Unsur khas: penggaris shift
Garis jendela shift (08:00–16:00 atau 16:00–01:00) dengan tanda tiap jam, zona toleransi telat (20 menit), posisi sekarang, penanda masuk (hijau bila tepat waktu, kuning bila telat) dan keluar. Dipakai di Beranda karyawan (satu penggaris besar) dan panel "Hari ini di kedai" pada Ringkasan owner (penggaris ringkas per karyawan). Kode: `components/ShiftRuler.jsx`; label aksesibel menyebut jam shift dan status.

## Tombol menurut fungsi
Utama (hitam, terbalik di mode gelap) untuk Simpan, Masuk, Kirim; hijau untuk setuju, valid, aktifkan; biru muda dengan pensil untuk ubah; merah untuk hapus, tolak, nonaktifkan; kuning muda untuk perhatian; putih bergaris untuk sekunder. Tindakan penting memakai dialog konfirmasi dengan Batal di kiri.

## Tata letak
Owner: sidebar hitam dengan menu berkelompok (Harian, Kelola, Lainnya), penanda aktif garis putih di kiri, kartu pengguna di bawah; judul halaman Jost tipis; panel bergaris tipis di atas latar abu. Ringkasan memuat empat angka, panel "Hari ini di kedai", panel "Menunggu keputusan", grafik, dan tabel gaji. Karyawan: navigasi bawah hitam rata penuh; Beranda berisi jam besar, penggaris shift, satu tombol presensi, status terakhir, dan ringkasan "Bulan ini".
