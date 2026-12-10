# Kamus Data

Seluruh data seed berlabel **DATA CONTOH** (nama fiktif). CSV contoh: `docs/data_contoh/` (kolom tambahan `data_label`). Waktu `timestamptz` disimpan UTC; tanggal kerja `work_date` mengikuti kalender WITA.

## users
| Kolom | Tipe | Deskripsi |
|---|---|---|
| id | uuid | Kunci utama |
| username | text | Unik (tanpa membedakan huruf besar/kecil) |
| name | text | Nama |
| role | text | `owner` atau `employee` |
| password_hash | text | Hash bcrypt (tidak pernah diekspor) |
| daily_wage | integer | Gaji per hari kerja (Rp). Gaji bulan = `daily_wage` × jumlah hari terjadwal |
| phone | text | Telepon (opsional) |
| is_active | boolean | Akun aktif |
| password_changed_at | timestamptz | Waktu sandi terakhir diganti; token yang terbit sebelumnya ditolak |
| session_id | uuid | Sesi aktif karyawan (satu perangkat); berganti setiap login/keluar |
| created_at | timestamptz | Waktu dibuat |

## shifts
| Kolom | Tipe | Deskripsi |
|---|---|---|
| id | uuid | Kunci utama |
| name | text | Nama shift |
| start_time, end_time | time | Jam mulai/selesai WITA (`24:00` = tengah malam) |
| crosses_midnight | boolean | Berakhir melewati tengah malam |

## schedules
| Kolom | Tipe | Deskripsi |
|---|---|---|
| id | uuid | Kunci utama |
| user_id | uuid | FK users |
| work_date | date | Tanggal kerja; unik per (user_id, work_date) |
| shift_id | uuid | FK shifts |

## attendance
| Kolom | Tipe | Deskripsi |
|---|---|---|
| id | uuid | Kunci utama |
| user_id, work_date | uuid, date | Unik per karyawan per tanggal; presensi ganda ditolak |
| shift_id | uuid | Shift yang berlaku |
| check_in_at, check_out_at | timestamptz | Waktu server presensi masuk/keluar |
| late_minutes | integer | floor(detik ÷ 60) sejak jam mulai shift, minimal 0 |
| in_lat, in_lng, in_accuracy_m | double | Koordinat & akurasi saat masuk (wajib untuk presensi mandiri; null hanya untuk koreksi manual owner) |
| in_distance_m, in_radius | int, bool | Jarak ke titik kedai (m) dan status dalam radius; null bila geofence nonaktif (migrasi 005) |
| out_lat, out_lng, out_accuracy_m | double | Saat keluar |
| user_agent | text | Browser/perangkat |
| device_id | text | Penanda perangkat acak (cookie) saat presensi masuk; untuk alasan `DEVICE_CHANGED` |
| ai_status | text | `pending`, `ok`, `unavailable` (belum dianalisis) |
| is_suspicious | boolean | Penandaan heuristik |
| ai_score | numeric | Skor 0–1 |
| ai_reasons | jsonb | `LOW_ACCURACY`, `IMPOSSIBLE_SPEED`, `UNUSUAL_TIME`, `OUTSIDE_GEOFENCE` |
| ai_checked_at | timestamptz | Waktu analisis |
| owner_review | text | `valid`, `invalid`, atau null |
| review_note | text | Catatan owner / alasan koreksi |
| source | text | `self` (presensi sendiri) atau `manual` (dikoreksi owner) |
| corrected_by | uuid | Owner yang mengoreksi |

## requests
| Kolom | Tipe | Deskripsi |
|---|---|---|
| id | uuid | Kunci utama |
| user_id | uuid | Pengaju |
| type | text | `izin`, `sakit`, `kasbon` |
| start_date, end_date | date | Rentang tanggal (null untuk kasbon) |
| reason | text | Alasan |
| amount | integer | Nominal kasbon (Rp) |
| status | text | `pending`, `approved`, `rejected`, `cancelled` |
| decided_by, decided_at, decision_note | uuid, timestamptz, text | Keputusan owner |
| deduct_month | char(7) | Bulan potong kasbon `YYYY-MM` |
| created_at | timestamptz | Waktu pengajuan |

## rules
| Kolom | Tipe | Deskripsi |
|---|---|---|
| key | text | Nama aturan (lihat `ATURAN.md`) |
| value | jsonb | Nilai |
| updated_at, updated_by | timestamptz, uuid | Jejak perubahan |

## payroll_snapshots
| Kolom | Tipe | Deskripsi |
|---|---|---|
| month, user_id | char(7), uuid | Kunci utama gabungan |
| data | jsonb | Hasil perhitungan gaji yang dibekukan (rincian harian, total, gaji bersih) |
| finalized_at, finalized_by | timestamptz, uuid | Waktu dan owner yang mengunci |

## chat_sessions, chat_messages, audit_log
- `chat_sessions(id, user_id, created_at)`; `chat_messages(id, session_id, role[user|assistant], content, status[ok|refused|error], latency_ms, created_at)`.
- `audit_log(id, user_id, action, entity, entity_id, detail jsonb, created_at)`: keputusan owner, perubahan aturan, tinjauan, perubahan data.

## gaji_bulanan.csv (turunan, untuk analitik)
`employee_id, employee_name, month, daily_wage, scheduled_days, gross_pay, present, late, leave, sick, absent, rejected_leave, late_fines, absence_deductions, absence_penalties, kasbon, total_deductions, net_salary`. Rumus: `gross_pay = daily_wage × scheduled_days`; `net_salary = gross_pay − late_fines − absence_deductions − absence_penalties − kasbon` (minimal 0).

## Rumus potongan (untuk Data Science)
- `late_fine(m)` = 0 jika m ≤ 20; `ceil((m − 20) ÷ 10) × 5000` untuk 21 ≤ m < 60; m ≥ 60 dihitung alpa (potong 1 hari gaji + Rp25.000).
- `gross_pay` = `daily_wage × jumlah hari terjadwal bulan itu` (bilangan bulat).
- Alpa = izin ditolak = `daily_wage + rejected_leave_penalty` (bawaan 25000); izin/sakit disetujui = 0. Kolom `absence_penalties` memuat tambahan penalti untuk alpa dan izin ditolak.

## day_overrides
Status satu hari yang ditetapkan owner (Detail karyawan). Mengalahkan presensi dan pengajuan pada tanggal itu.
| Kolom | Tipe | Deskripsi |
|---|---|---|
| user_id, work_date | uuid, date | Kunci utama (satu penetapan per karyawan per tanggal) |
| status | text | `izin`, `sakit`, atau `alpa` (Hadir = baris `attendance` manual; Libur = jadwal dihapus) |
| note | text | Alasan (wajib) |
| set_by, set_at | uuid, timestamptz | Owner yang menetapkan dan waktunya |

`shifts.is_active` (boolean): shift nonaktif tidak bisa dipilih di jadwal baru; riwayat tetap.
