# Asumsi & Pertanyaan Konfirmasi untuk Owner

Nilai di bagian A sudah disetujui owner (Project Plan). Bagian B adalah **asumsi tim yang belum dikonfirmasi** — semuanya dapat diubah di menu Pengaturan Aturan (tabel `rules`) tanpa mengubah kode.

## A. Disetujui owner
| Aturan | Nilai |
|---|---|
| Toleransi keterlambatan | 20 menit |
| Denda | Rp5.000 tiap kelipatan 10 menit |
| Tambahan jika izin ditolak | Rp25.000 |
| Kasbon | dipotong dari gaji |

## B. Asumsi tim (belum dikonfirmasi)
| # | Asumsi | Kunci aturan | Nilai awal | Pertanyaan untuk owner |
|---|---|---|---|---|
| 1 | Cara menghitung kelipatan | `late_calc_mode` | `after_tolerance`: denda = ceil((telat − 20) ÷ 10) × 5.000; telat ≤ 20 = 0 | **Telat 21–30 menit didenda Rp5.000 (kelipatan dihitung setelah toleransi) atau Rp15.000 (dihitung dari menit pertama)?** |
| 2 | Alpa dipotong sebesar gaji harian | `absence_deduction_mode` | `daily_wage`: potongan = gaji harian karyawan (atau nilai tetap bila mode `fixed`) | Berapa potongan satu hari alpa? Sebesar gaji harian, atau nilai tetap? |
| 12 | Gaji dihitung per hari kerja | `users.daily_wage` | Gaji bulan = gaji harian × jumlah hari terjadwal bulan itu (contoh Rp120.000 × 25 hari = Rp3.000.000); semua angka bulat | Apakah karyawan digaji per hari kerja? Berapa gaji harian tiap karyawan? |
| 3 | Izin ditolak | `rejected_leave_penalty` | diperlakukan alpa (potong harian) + Rp25.000 | Apakah izin ditolak = alpa + Rp25.000, atau hanya Rp25.000? |
| 4 | Izin/sakit disetujui tidak dipotong | `approved_leave_deduct`, `approved_sick_deduct` | false | Apakah izin/sakit yang disetujui benar-benar tanpa potongan? |
| 5 | Kasbon dipotong sekali penuh | `deduct_month` per pengajuan | bulan keputusan; owner dapat memilih bulan saat menyetujui | Apakah kasbon boleh dipotong sekali penuh? (cicilan di luar scope) |
| 6 | Batas kasbon | `max_kasbon` | Rp1.000.000 per pengajuan | Berapa batas kasbon yang wajar? |
| 7 | Potongan melebihi gaji | — | gaji bersih = 0, selisih dicatat sebagai `shortfall`, tampil peringatan | Bagaimana jika potongan lebih besar dari gaji? |
| 8 | Jendela presensi masuk | `checkin_window_before_min` | 60 menit sebelum shift sampai shift selesai | Berapa menit sebelum shift karyawan boleh presensi? |
| 9 | Validasi lokasi | `geofence_enabled` | nonaktif; koordinat hanya dicatat untuk analisis, tidak memblokir presensi | Apakah perlu pembatasan lokasi di sekitar kedai? Berapa koordinat dan radiusnya? |
| 10 | Shift contoh | tabel `shifts` | Pagi 08:00–16:00, Siang 12:00–20:00, Malam 16:00–24:00 | Berapa jam shift sebenarnya? |
| 11 | Hari kerja | jadwal | Data contoh: Senin–Sabtu, Minggu libur | Hari apa karyawan libur? |

## C. Keputusan teknis kecil (ambiguitas di spesifikasi)
- **Pengajuan masih menunggu** pada hari yang tidak ada presensi: tidak dipotong dulu; hari diberi status "Menunggu keputusan" dan dihitung setelah owner memutuskan.
- **Hari ini** tanpa presensi dianggap "belum berlangsung", bukan alpa; alpa hanya untuk tanggal sebelum hari ini.
- **Tanpa pecahan:** gaji dihitung dari gaji harian × hari terjadwal sehingga seluruh angka bilangan bulat; tidak ada pembulatan.
- **Menit keterlambatan** = `floor(detik ÷ 60)` dari jam mulai shift (20 menit 59 detik = 20 menit = tanpa denda).
- **Bulan tanpa data:** `hasData=false`, pesan "Belum ada data untuk bulan ini", `netSalary=null` (bukan error).
- **Chatbot** saat kuota/lambat: bila pertanyaan cocok FAQ, jawaban FAQ diberikan beserta pemberitahuan (HTTP 200, `source: "faq"`); bila tidak cocok, API mengembalikan `CHATBOT_QUOTA` (503) atau `CHATBOT_TIMEOUT` (504). Tanpa `GEMINI_API_KEY`, chatbot memakai FAQ.
- Kode galat tambahan di luar daftar kontrak: `ALREADY_DECIDED` (409), `IN_USE` (409).
- **Penguncian gaji:** gaji dihitung langsung sampai owner menekan "Kunci gaji bulan ini" (snapshot di `payroll_snapshots`). Bulan terkunci tidak berubah; kasbon dan koreksi presensi ke bulan terkunci ditolak (`MONTH_LOCKED`) sampai kunci dibuka. Hanya bulan yang sudah berjalan yang bisa dikunci.
- **Koreksi presensi owner** (penambahan di luar kontrak awal, tidak masuk daftar di luar scope): alasan wajib, ditandai `manual`, tercatat di `audit_log`, memakai jadwal shift pada tanggal itu.
- **Akun nonaktif** kehilangan akses seketika (status diperiksa di setiap permintaan, cache 15 detik dibersihkan saat dinonaktifkan).
- **Geofence** dihitung di backend untuk mode `stub` maupun `remote`; hanya menandai, tidak menolak.
- **Presensi yang lupa keluar** tidak ditutup otomatis; ditandai "Belum presensi keluar" dan dapat dikoreksi owner. Gaji dihitung dari presensi masuk sehingga tidak terpengaruh.
- **Karyawan nonaktif** tetap muncul pada bulan ketika ia punya presensi.
- **Chatbot FAQ** memakai kata kunci bertingkat (semua kata dalam satu kunci harus ada) agar pertanyaan di luar konteks ditolak; ini cadangan, kualitas terbaik tetap dengan Gemini.
- **Struktur kode:** `routes → controllers → services → db` (lihat `CONTRIBUTING.md`).
- Seed memakai tanggal relatif terhadap hari menjalankan; `SEED_TODAY` memberi hasil identik (dipakai untuk CSV di `docs/data_contoh/`).
