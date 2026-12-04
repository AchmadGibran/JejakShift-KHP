# Catatan perubahan

## Detail karyawan, jadwal massal, batas kasbon, konfirmasi, dan penyegaran UI
- `feat(owner): halaman Detail karyawan` — tabel bulanan per karyawan (shift, jam masuk/keluar, status, potongan harian/denda/penalti/total); status Hadir/Izin/Sakit/Alpa/Libur dapat diubah owner dengan alasan; tanggal setelah hari ini dan bulan terkunci tidak bisa diubah. Tombol Koreksi di Presensi dan Rincian di Gaji mengarah ke halaman ini. Migrasi `004_day_override_shift_active.sql`.
- `feat(schedule): atur jadwal massal` — `POST /schedules/apply` (karyawan × rentang × hari dalam pekan × shift/kosongkan); `PATCH /shifts/{id}/active` menonaktifkan shift sekaligus mengosongkan jadwal mendatang. Data contoh kini 2 shift (Pagi, Malam 16:00–01:00).
- `feat(kasbon)!: batas kasbon = hari hadir × gaji harian − kasbon aktif` — aturan `max_kasbon` dihapus; `GET /requests/kasbon-limit` untuk formulir karyawan.
- `feat(ui): dialog konfirmasi` untuk semua tindakan penting (simpan, nonaktifkan, setuju/tolak, kunci gaji, jadwal massal, keluar, batalkan pengajuan, presensi keluar).
- `feat(ui): tema baru` — krem hangat + espresso, ikon dan warna tombol menurut fungsi (hijau simpan/setuju, biru ubah/rincian, merah hapus/tolak/nonaktifkan, kuning perhatian), kartu berbayang, animasi, sidebar gelap, bar navigasi melayang.
- `feat(payroll)!: alpa diperlakukan sama dengan izin ditolak` — potongan harian + Rp25.000; key `rejectedLeavePenalties` → `absencePenalties`.

## Gaji harian & penataan struktur kode
- `feat(payroll)!: gaji per hari kerja` — gaji bulan = `daily_wage` × hari terjadwal; seluruh angka bilangan bulat (tanpa pembagian/pecahan). Mode potongan alpa `daily_prorata` → `daily_wage`. Migrasi `003_daily_wage.sql` (menggantikan `users.base_salary`; data lama diperkirakan 26 hari, dibulatkan Rp5.000).
- `refactor(api): pisahkan routes → controllers → services` — satu berkas route per sumber daya, controller tipis, tanpa `router.use(authenticate)` global (alamat tak dikenal kembali 404).
- `refactor(payroll): tulis ulang mesin potongan` — struktur modular, JSDoc, tanpa pembulatan tersisa.
- `chore: tambah .editorconfig, .nvmrc, CONTRIBUTING.md, skrip format/format:check, CI memeriksa format`.
- `fix(lint): izinkan variabel berawalan _ dan rest-sibling pada no-unused-vars`.
- `docs: perbarui kamus data, ASUMSI (baris 2 & 12), API, panduan, TEST_LOG, CHECKLIST_MAPPING`.

**Setelah menimpa file:** `npm install`, `npm run migrate` (menerapkan 003), lalu `npm run seed` agar data contoh memakai gaji harian (skenario emas Raka tetap Rp2.635.000), dan `npm run format` sekali.

## Perbaikan hasil audit mendalam
Usulan pesan commit (Conventional Commits):
- `fix(attendance): tampilkan tombol presensi keluar untuk shift malam setelah lewat 00:00`
- `fix(auth): periksa status aktif akun di setiap permintaan; nonaktif berlaku seketika`
- `fix(chatbot): pencocokan FAQ berskor + kata kunci bertingkat; tolak pertanyaan di luar konteks`
- `feat(attendance): koreksi presensi manual oleh owner (alasan wajib, audit, source=manual)`
- `feat(attendance): geofence dihitung di backend untuk semua mode AI; owner mengatur titik & radius`
- `feat(payroll): kunci/buka kunci gaji bulanan (snapshot); karyawan nonaktif tetap tampil pada bulan berpresensi`
- `feat(ui): tab Jadwal di riwayat karyawan; penanda "Belum presensi keluar"; grafik pola kehadiran 7 hari`
- `fix(ui): pemilih bulan lintas browser; tata letak owner rata kiri; label kartu potongan`
- `feat(api): batas laju umum 300/menit; Swagger memuat contoh body & skema galat`
- `test: tes layanan dengan DB tiruan (presensi, chatbot, auth); tes FAQ ≥10 pertanyaan di luar konteks`
- `docs: TEST_LOG format kasus uji, CHECKLIST_MAPPING Main/Side Quest, mockup 6 layar sesuai handoff, diagram arsitektur`

**Migrasi baru:** `backend/migrations/002_manual_attendance_and_payroll_lock.sql` — jalankan `npm run migrate` (jangan `npm run seed` bila ingin mempertahankan data uji). Tidak ada variabel `.env` baru.
