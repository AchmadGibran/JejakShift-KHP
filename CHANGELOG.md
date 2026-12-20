# Catatan perubahan

## v5.2 — gateway AI untuk chatbot

- `feat(chatbot)`: chatbot mencoba gateway AI kompatibel OpenAI lebih dulu (`AI_GATEWAY_BASE_URL`, `AI_GATEWAY_API_KEY`, `AI_GATEWAY_MODEL`), lalu Gemini, lalu FAQ statis. Tanpa ketiga env gateway, perilaku sama seperti sebelumnya.
- `chore(health)`: `/health` melaporkan `chatbot: gateway | gemini | faq`.

## v5.1 — verifikasi wajah opsional saat presensi masuk

- `feat(presensi)`: owner dapat menyalakan **Verifikasi wajah (eksperimental)** di Pengaturan Aturan (`face_check_enabled`, mati bawaan). Karyawan yang dikenali model (`FACE_LABELS`, bawaan `apridho,gibran,taroqi`) diminta foto selfie dari kamera depan; server meneruskannya ke `POST /v1/attendance/face-verify` layanan AI bersamaan dengan analisis lokasi.
- Hasil hanya **menandai** presensi untuk ditinjau (`FACE_MISMATCH`, `FACE_UNKNOWN`, `FACE_LOW_CONFIDENCE`, `FACE_NOT_DETECTED`, `FACE_NOT_PROVIDED`), tidak pernah menolak. Layanan AI mati menghasilkan `FACE_UNAVAILABLE` yang hanya informasi. Analisis ulang oleh owner mempertahankan alasan `FACE_*`.
- Privasi: foto tidak disimpan, tidak dicatat di log, dan tidak dikembalikan ke klien; respons ke karyawan tidak menyebut siapa yang dikira model.
- `feat(frontend)`: komponen `SelfieCapture` (kamera depan, foto dikecilkan ±480 px JPEG), pilihan presensi tanpa foto bila kamera ditolak, label alasan bahasa Indonesia.
- `fix(deploy)`: `Permissions-Policy` frontend diubah dari `camera=()` ke `camera=(self)` agar kamera bisa dipakai.
- `chore(api)`: `POST /attendance/check-in` memakai batas body 400 KB (rute lain tetap 50 KB); `req.user` kini memuat `username`.

## v5 — integrasi dasbor Streamlit + pemeriksaan menyeluruh

**Integrasi**

- `feat(auth)`: `POST /auth/dashboard-token` menerbitkan token 1 jam (`scope=dashboard`, owner saja). Token ini hanya diterima untuk `GET /reports/dashboard` dan `PUT /schedules` (tanggal hari ini dan setelahnya), tidak lewat cookie, dan mati bila akun dinonaktifkan atau sandi diganti.
- `feat(report)`: `GET /reports/dashboard` memberi paket data dasbor dengan status harian dan rupiah dari mesin gaji yang sama dengan menu Gaji (koreksi owner, tinjauan presensi, dan bulan terkunci ikut). Tanpa koordinat GPS/telepon/username.
- `feat(frontend)`: menu Dasbor menyematkan Streamlit dengan token otomatis dan tema yang sama; tombol Muat ulang dan Buka di tab baru.
- `refactor(dashboard)`: `app.py` 2.035 baris dipecah menjadi paket `khp/` (api, auth, data, roster, theme, plotting, components) + tes pytest; dasbor kini bagian repo ini (`dashboard/`).

**Perbaikan dari pemeriksaan menyeluruh**

- `fix(dashboard)!`: cache data tidak memakai token sebagai kunci, sehingga setelah satu pengguna masuk, pengunjung lain bisa melihat data gaji selama cache aktif. Kunci cache kini memuat token.
- `fix(dashboard)!`: login otomatis dari `KHP_USERNAME`/`KHP_PASSWORD` dan form kata sandi dihapus (alamat Streamlit publik tidak boleh membuka data tanpa token, dan kata sandi owner tidak boleh dititipkan ke layanan lain).
- `fix(dashboard)`: "Terapkan Langsung ke Jadwal" selalu gagal (mengirim `{items: [...]}`, server meminta array); kini benar, meminta konfirmasi, melewati tanggal lampau, dan mengosongkan hari libur agar jadwal sama dengan yang ditampilkan.
- `fix(dashboard)`: dasbor tidak memperhitungkan koreksi owner dan presensi bertanda tidak valid, tidak memotong gaji izin/sakit yang disetujui, dan menghitung hari ini yang belum selesai sebagai alpa. Kini semua mengikuti server.
- `fix(dashboard)`: bulan/tahun bawaan rekomendasi kini bulan depan; tanggal memakai WITA dari server (bukan jam server Streamlit); shift digabung berdasarkan id, bukan nama (nama ganda menggandakan baris).
- `fix(dashboard)`: `st.components.v1.html` (akan dihapus Streamlit) diganti CSS biasa.
- `perf(jadwal)`: `PUT /schedules` memakai satu kueri per kelompok, bukan 3 kueri per sel (155 sel sebelumnya berisiko melewati batas waktu fungsi Vercel); batas 400 menjadi 1000 sel.
- `fix(security)`: batas laju global memakai token yang tidak diverifikasi sebagai kunci, sehingga header Authorization palsu yang berganti-ganti menghindari batas dan menggembungkan tabel `rate_limits`. Kini hanya token bertanda tangan valid yang punya keranjang sendiri; selain itu per IP.
- `fix(validasi)`: pesan galat daftar (`array`) berbahasa Indonesia.

## v4.3 — masukan advisor (UI/UX & aturan presensi)

- `feat(presensi)!`: presensi masuk **ditutup** saat keterlambatan mencapai batas alpa (`late_absent_min`, bawaan 60 menit) atau saat shift selesai bila lebih dulu (`CHECKIN_CLOSED`). Beranda menampilkan kartu "Presensi masuk ditutup" beserta jamnya; presensi keluar tetap dibuka sampai 4 jam setelah shift selesai.
- `feat(ui)`: keterlambatan ditulis dalam jam dan menit ("2 jam 50 menit"), bukan ratusan menit. Telat yang mencapai batas alpa ditulis **Alpa**, bukan "terlambat".
- `feat(auth)`: satu perangkat aktif per akun karyawan. Login di perangkat lain mengakhiri sesi sebelumnya (`SESSION_REPLACED`) dan halaman Masuk menjelaskan alasannya. Keluar juga mencabut sesi di server. Owner tetap bisa memakai laptop dan ponsel bersamaan.
- `feat(ai)`: presensi dari perangkat berbeda dengan presensi sebelumnya ditandai **Perlu ditinjau** (`DEVICE_CHANGED`). Label alasan `STATIC_FAKE_GPS` dan `ML_GPS_ANOMALY` dari layanan AI kini berbahasa Indonesia.
- `feat(jadwal)`: jadwal karyawan menampilkan hari ini paling atas, lalu hari berikutnya; hari yang sudah lewat dipindah ke bagian "Sudah lewat" yang bisa dibuka. Beranda pada hari libur langsung menampilkan shift berikutnya.
- `feat(owner)`: Ringkasan "Hari ini di kedai" menampilkan **Alpa** setelah presensi ditutup, serta Izin/Sakit bagi yang pengajuannya disetujui.
- `fix(ui)`: pemilih bulan, tab, dan tombol cetak memenuhi lebar layar ponsel; tombol panah 44 px; konten bawah tidak lagi tertutup tombol chatbot; baris potongan slip tidak terpotong.
- `fix(chatbot)`: jawaban Gemini menampilkan **tebal** dan daftar butir dengan benar (sebelumnya tanda `**` ikut tampil).
- `chore(db)`: migrasi `007_single_session_device.sql` (`users.session_id`, `attendance.device_id`). **Wajib dijalankan sebelum deploy.**

## v4.2

- `feat(ai)`: layanan AI (`ai-service`) siap di-deploy ke Vercel sebagai proyek ketiga (`.python-version`, `.vercelignore`); versi `scikit-learn` dikunci ke 1.9.1 sesuai model `model_gps.joblib`.
- `feat(ai)`: backend mengirim pengaturan geofence (aktif/tidak, titik, radius) ke layanan AI. Bila owner mematikan geofence, layanan AI tidak menandai presensi hanya karena jauh dari kedai; radius 150 m tidak lagi tertanam di kode.
- `docs`: langkah deploy layanan AI di `docs/DEPLOY.md` (bagian 4b).

## v4.1

- `fix(shift)`: shift dengan jam selesai lebih awal dari jam mulai (mis. 23:00–07:00) otomatis dihitung lewat tengah malam. Sebelumnya, bila centang "lewat tengah malam" terlupa, presensi masuk tidak pernah terbuka. Centang di form shift dihapus.
- `fix(presensi)`: presensi keluar dibatasi sampai 4 jam setelah shift selesai (`CHECKOUT_CLOSED`), agar presensi yang lupa ditutup tidak tertutup keesokan harinya dengan jam yang salah.
- `feat(presensi)`: Beranda menjelaskan alasan tombol mati: jam presensi dibuka, shift sudah selesai, atau batas keluar lewat (`/attendance/today` kini mengirim `window` dan `reason` yang lebih rinci).
- `refactor(frontend)`: halaman Karyawan & Jadwal (938 baris) dipecah ke folder `pages/owner/staff/` (EmployeeList, EmployeeForm, ShiftForm, ScheduleBoard, BulkSchedule, EditDayModal) agar mudah dibaca dan diubah.
- `fix(api)`: body terlalu besar kini dijawab 413 `PAYLOAD_TOO_LARGE`, bukan 500; ekspor CSV juga menetralkan sel yang diawali tab/CR (formula injection).
- `fix(requests)`: pengajuan izin/sakit yang dikirim bersamaan tidak bisa lolos cek tumpang tindih (kunci per karyawan).

## v4 — Supabase + Vercel, pengerasan keamanan, desain ulang

**Deploy & database**

- `feat(db)`: dukungan Supabase: TLS dengan verifikasi CA (`DATABASE_CA_CERT`), ukuran pool menyesuaikan serverless, migrasi per berkas dalam transaksi + kunci advisory.
- `feat(db)`: migrasi `006_security_hardening.sql`: RLS di semua tabel + cabut akses `anon`/`authenticated` (Data API Supabase tertutup), `users.password_changed_at`, tabel `rate_limits`, indeks kueri bulanan.
- `chore(deploy)`: Vercel untuk frontend (`frontend/vercel.json`: rewrite `/api`, CSP ditegakkan, HSTS) dan backend (`backend/vercel.json`, region `sin1`). Render/Netlify dihapus. Docker: nginx meneruskan `/api` ke backend.

**Keamanan**

- `feat(auth)!`: sesi pindah dari `localStorage` ke cookie `httpOnly` + `SameSite=Strict`; header `X-Requested-With` wajib untuk perubahan data via cookie (CSRF); `POST /auth/logout`.
- `feat(auth)`: ganti sandi (sendiri atau oleh owner) mengakhiri semua sesi lama.
- `feat(security)`: rate limit disimpan di PostgreSQL di produksi; limiter global per sesi.
- `fix(payroll)`: semua jalur yang mengubah bulan terkunci ditolak `MONTH_LOCKED` (keputusan izin/sakit, jadwal per sel, pengajuan izin/sakit); kunci gaji hanya untuk bulan yang sudah berakhir.
- `fix(requests)`: pengajuan kasbon serentak tidak bisa melewati batas (kunci per karyawan); username kembar bersamaan tidak lagi galat 500.
- `fix(chatbot)`: model bawaan `gemini-3.5-flash` (`gemini-2.0-flash` sudah dimatikan Google); FAQ tidak lagi menyebut presensi boleh tanpa lokasi.

**Aturan**

- `docs`: seluruh aturan berstatus disetujui owner (`docs/ATURAN.md` menggantikan `ASUMSI.md`); label "Asumsi tim" dihapus dari Pengaturan Aturan.
- `feat(payroll)`: peringatan bila denda + kasbon > 50% upah (PP 36/2021 Pasal 65); angka tidak diubah otomatis.
- `docs`: `ANALISIS.md` (kelayakan jangka panjang, risiko hukum, audit keamanan), `DEPLOY.md`.

**UI/UX**

- `feat(ui)`: unsur khas ubin hitam-putih; Beranda karyawan baru (jam, shift + status dalam satu kartu); owner punya navigasi bawah di ponsel dengan lencana jumlah pengajuan; tabel menjadi kartu di layar kecil; presensi dikelompokkan per tanggal; menu akun; pemilih bulan dengan tombol sebelum/berikut; ikon aplikasi & manifest.
- `fix(ui)`: teks yang salah (izin/sakit disetujui "tanpa potongan" → potong 1 hari tanpa denda); info ganda dihapus (catatan DATA CONTOH berulang, hint jadwal dobel, ringkasan ganda); slip hanya menampilkan potongan yang ada dan hari yang sudah berlangsung; panduan karyawan hanya menampilkan bab karyawan.

**Struktur kode**

- `refactor(backend)`: controller tipis; seluruh SQL dan aturan bisnis di `services/` (baru: `authService`, `employeeService`, `requestService`, `scheduleService`, `shiftService`, `reportService`); konfigurasi dikelompokkan (`config.db`, `config.auth`, `config.ai`, `config.chatbot`); seluruh berkas diformat Prettier.
- `chore`: `docs/PANDUAN.md` satu sumber, disalin oleh `npm run sync:guide` (dicek di CI).
- `test`: `tests/security.test.js` (cookie + CSRF, sesi setelah ganti sandi, SSL Supabase, kunci gaji) dan tes batas 50%.

## v3 — aturan gaji disederhanakan, lokasi wajib, peta radius, keamanan

- `feat(payroll)!`: izin/sakit disetujui dipotong 1 hari gaji tanpa denda; izin ditolak = alpa (1 hari + denda). Opsi `approved_*_deduct`, `absence_deduction_mode`, `absence_fixed_amount`, `late_calc_mode` dihapus (rumus tetap).
- `feat(payroll)!`: telat ≥ 60 menit (`late_absent_min`) dicatat alpa. Presensi ditandai "Tidak valid" oleh owner = alpa.
- `feat(payroll)`: `earnedDays`, `earnedPay`, `accruedNet` (gaji sementara) dan `kasbonItems` (alasan kasbon) di hasil gaji; tampil di slip & Beranda karyawan.
- `feat(attendance)!`: lokasi wajib (`LOCATION_REQUIRED`); `in_distance_m`/`in_radius` (migrasi 005); tinjauan ditolak bila bulan terkunci.
- `feat(ui)`: peta radius (Leaflet) di Pengaturan; slip cetak tidak terpotong; penjelasan "Perlu ditinjau".
- `fix(security)`: JWT HS256 terkunci, rahasia produksi ≥ 32 karakter, Swagger mati di produksi, `Cache-Control: no-store`, limiter login per IP+username, header keamanan frontend (`public/_headers`), `npm audit` di CI.

## Mode gelap, penggaris shift, dan isi halaman lebih padat

- `feat(ui): mode gelap` — token warna menjadi variabel CSS (terang/gelap); tombol di header dan halaman masuk; pilihan tersimpan dan mengikuti sistem; tanpa kedip; cetak slip tetap terang. Dokumen: `docs/DESAIN.md`.
- `feat(ui): penggaris shift` — komponen `ShiftRuler` di Beranda karyawan dan panel "Hari ini di kedai" pada Ringkasan owner.
- `feat(owner): Ringkasan` — panel "Hari ini di kedai" dan "Menunggu keputusan"; `feat(karyawan): Beranda` — kartu "Bulan ini".
- `feat(ui): sidebar owner` berkelompok, item tidak aktif lebih redup, kartu pengguna di bawah.
- `fix(a11y): batas kolom isian` minimal 3:1 di kedua mode.

## Detail karyawan, jadwal massal, batas kasbon, konfirmasi, dan penyegaran UI

- `feat(owner): halaman Detail karyawan` — tabel bulanan per karyawan (shift, jam masuk/keluar, status, potongan harian/denda/penalti/total); status Hadir/Izin/Sakit/Alpa/Libur dapat diubah owner dengan alasan; tanggal setelah hari ini dan bulan terkunci tidak bisa diubah. Tombol Koreksi di Presensi dan Rincian di Gaji mengarah ke halaman ini. Migrasi `004_day_override_shift_active.sql`.
- `feat(schedule): atur jadwal massal` — `POST /schedules/apply` (karyawan × rentang × hari dalam pekan × shift/kosongkan); `PATCH /shifts/{id}/active` menonaktifkan shift sekaligus mengosongkan jadwal mendatang. Data contoh kini 2 shift (Pagi, Malam 16:00–01:00).
- `feat(kasbon)!: batas kasbon = hari hadir × gaji harian − kasbon aktif` — aturan `max_kasbon` dihapus; `GET /requests/kasbon-limit` untuk formulir karyawan.
- `feat(ui): dialog konfirmasi` untuk semua tindakan penting (simpan, nonaktifkan, setuju/tolak, kunci gaji, jadwal massal, keluar, batalkan pengajuan, presensi keluar).
- `feat(ui)!: identitas visual dari logo KHP` — hitam putih murni, wordmark KHP, Jost tipis + Figtree, tanpa gradasi dan bayangan kartu, radius bertingkat, teks minimal 12 px; tombol utama hitam, hijau untuk setuju/valid/aktifkan, biru untuk ubah, merah untuk hapus/tolak/nonaktifkan. Lihat `docs/DESAIN.md`.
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
