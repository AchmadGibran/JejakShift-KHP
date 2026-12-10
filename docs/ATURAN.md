# Aturan Presensi & Gaji (disetujui owner)

Seluruh aturan di bawah ini **sudah dicek dan disetujui owner Kedai Hitam Putih**. Nilai angka disimpan di tabel `rules` dan bisa diubah owner di menu **Pengaturan Aturan** tanpa mengubah kode. Rumusnya tetap (bukan opsi) dan diimplementasikan di `backend/src/services/payrollEngine.js`.

> Dokumen ini menggantikan `ASUMSI.md`. Kajian kelayakan jangka panjang dan risiko hukum ada di `ANALISIS.md`.

## A. Gaji dan potongan

| # | Aturan | Kunci aturan | Nilai |
|---|---|---|---|
| 1 | Gaji per hari kerja | `users.daily_wage` | Gaji bulan = gaji harian × jumlah hari terjadwal bulan itu. Semua angka bilangan bulat. |
| 2 | Toleransi keterlambatan | `late_tolerance_min` | 20 menit, tanpa denda |
| 3 | Denda keterlambatan | `late_step_min`, `late_step_fine` | ceil((telat − toleransi) ÷ 10) × Rp5.000. Telat 21–30 menit = Rp5.000 |
| 4 | Batas terlambat jadi alpa | `late_absent_min` | 60 menit (sudah termasuk toleransi). Presensi masuk **ditutup** tepat di batas ini; karyawan yang belum masuk dihitung alpa dan, bila ada alasan, menghubungi owner untuk koreksi |
| 5 | Alpa | `rejected_leave_penalty` | Potong 1 hari gaji + denda Rp25.000. Berlaku untuk: tidak hadir tanpa pengajuan, izin ditolak, presensi ditandai tidak valid, telat ≥ 60 menit |
| 6 | Izin/sakit disetujui | — | Potong 1 hari gaji, tanpa denda |
| 7 | Kasbon | `deduct_month` per pengajuan | Dipotong sekali penuh pada bulan yang dipilih owner saat menyetujui |
| 8 | Batas kasbon | — (otomatis) | (hari hadir + terlambat bulan berjalan sampai hari ini) × gaji harian − kasbon yang menunggu/disetujui untuk bulan itu |
| 9 | Potongan melebihi gaji | — | Gaji bersih = Rp0, selisih dicatat sebagai `shortfall` dan tampil peringatan |
| 10 | Gaji sementara | — | (hadir + terlambat) × gaji harian − denda telat − denda alpa − kasbon, minimal 0. Tampil di Beranda dan slip |

## B. Presensi

| # | Aturan | Kunci aturan | Nilai |
|---|---|---|---|
| 11 | Jendela presensi masuk | `checkin_window_before_min`, `late_absent_min` | Dibuka 60 menit sebelum shift dimulai, ditutup 60 menit setelah shift dimulai (batas alpa) atau saat shift selesai bila lebih dulu (`CHECKIN_CLOSED`) |
| 12 | Lokasi | — | GPS wajib saat presensi masuk dan keluar (server menolak tanpa koordinat, `LOCATION_REQUIRED`) |
| 13 | Radius kedai | `geofence_*` | Diatur owner di peta. Di luar radius hanya **ditandai** untuk ditinjau, tidak ditolak |
| 14 | Shift | tabel `shifts` | Pagi 08:00–16:00, Malam 16:00–01:00; owner bisa menambah atau menonaktifkan shift |
| 15 | Hari kerja | tabel `schedules` | Diatur owner per karyawan per tanggal (data contoh: Senin–Sabtu) |
| 16 | Tinjauan presensi janggal | `attendance.owner_review` | Valid = diakui; Tidak valid = alpa; belum ditinjau = dihitung normal |
| 17 | Koreksi status harian | tabel `day_overrides` | Owner bisa menetapkan Hadir/Izin/Sakit/Alpa/Libur dengan alasan wajib; tercatat di `audit_log` |
| 18 | Terlambat bukan pilihan manual | — | Otomatis dari jam masuk; diubah lewat Hadir + jam masuk |
| 19 | Satu perangkat aktif per karyawan | `users.session_id` | Login di perangkat lain mengakhiri sesi di perangkat sebelumnya (`SESSION_REPLACED`). Owner tidak dibatasi |
| 20 | Perangkat berbeda | `attendance.device_id` | Presensi dari perangkat yang berbeda dengan presensi sebelumnya ditandai **Perlu ditinjau** (`DEVICE_CHANGED`), tidak ditolak |

## C. Keputusan teknis
- **Pengajuan masih menunggu** pada hari tanpa presensi: belum dipotong; status hari "Menunggu keputusan".
- **Hari ini** tanpa presensi dianggap "belum berlangsung", bukan alpa. Alpa hanya untuk tanggal sebelum hari ini.
- **Menit keterlambatan** = `floor(detik ÷ 60)` dari jam mulai shift (20 menit 59 detik = 20 menit = tanpa denda).
- **Bulan tanpa data**: `hasData=false`, pesan "Belum ada data untuk bulan ini", `netSalary=null`.
- **Penguncian gaji**: hanya untuk bulan yang **sudah berakhir** (agar presensi hari terakhir tidak tertinggal). Setelah dikunci, angka diambil dari snapshot. Selama terkunci, semua perubahan yang memengaruhi bulan itu ditolak `MONTH_LOCKED`: koreksi presensi, tinjauan, status hari, jadwal, keputusan izin/sakit, pengajuan izin/sakit baru, dan pemotongan kasbon ke bulan itu.
- **Izin** hanya untuk hari ini dan setelahnya; **sakit** sampai 7 hari ke belakang; rentang maksimal 31 hari.
- **Peringatan 50%**: bila denda + kasbon melebihi 50% upah bulan itu, aplikasi memberi peringatan kepada owner (PP 36/2021 Pasal 65). Angka tidak diubah otomatis.
- **Presensi keluar** diterima sampai 4 jam setelah shift selesai. Presensi yang lupa ditutup tidak ditutup otomatis; ditandai "Belum presensi keluar" dan dikoreksi owner. Gaji dihitung dari presensi masuk.
- **Kenapa presensi ditutup di batas alpa?** Datang setelah batas itu tetap alpa, jadi tombol presensi yang masih terbuka hanya menyesatkan ("terlambat 170 menit" padahal hasilnya alpa). Penutupan membuat catatan jujur: tidak masuk sampai batas = alpa. Pengecualian ditangani owner lewat **Koreksi**.
- **Kenapa satu perangkat, bukan kunci perangkat permanen?** Kunci permanen membuat karyawan terkunci saat ganti ponsel atau menghapus data browser. Pembatasan satu sesi aktif ditambah tanda perangkat berbeda mencegah akun dipakai bersamaan dan membuat titip presensi terlihat oleh owner, tanpa mengunci karyawan. Pemeriksaan langsung owner di kedai tetap menjadi kontrol utama.
- **Tampilan durasi**: keterlambatan ditampilkan dalam jam dan menit (mis. "2 jam 50 menit"), bukan ratusan menit.
- **Shift lewat tengah malam** ditentukan otomatis: jam selesai ≤ jam mulai berarti shift berakhir keesokan harinya.
- **Akun nonaktif atau kata sandi diganti**: sesi lama langsung tidak berlaku (diperiksa setiap permintaan, cache 15 detik dibersihkan saat itu juga).
- **Chatbot**: bila Gemini kuota habis/lambat dan pertanyaan cocok FAQ, jawaban FAQ diberikan beserta pemberitahuan; bila tidak cocok, `CHATBOT_QUOTA` (503) atau `CHATBOT_TIMEOUT` (504).
- **Seed** memakai tanggal relatif terhadap hari menjalankan; `SEED_TODAY` memberi hasil identik.
