# Dasbor KHP (Streamlit, tim Data Science)

Dasbor analitik untuk owner Kedai Hitam Putih: ketepatan jam masuk, keterlambatan, potongan gaji, dan
rekomendasi jadwal shift bulanan. Dibuka dari menu **Dasbor** di aplikasi utama (iframe).

## Cara kerja
```
Aplikasi KHP (menu Dasbor)  --POST /auth/dashboard-token-->  API  (owner saja, berlaku 1 jam)
        |  iframe: https://<dasbor>.streamlit.app/?token=...&theme=dark|light&embed=true
        v
Dasbor Streamlit  --GET /reports/dashboard-->  API   (data + angka rupiah dari MESIN GAJI yang sama dengan menu Gaji)
                  --PUT /schedules----------->  API   (hanya saat owner menekan "Terapkan ke Jadwal Aplikasi")
```
- **Tidak ada login di dasbor.** Tanpa token, dasbor hanya menampilkan petunjuk. Token dipindah ke memori
  sesi lalu dihapus dari URL. Token hanya boleh memanggil dua rute di atas dan kedaluwarsa dalam 1 jam.
- **Angka tidak dihitung ulang di Python.** Status harian dan rupiah datang dari server (koreksi owner,
  tinjauan presensi, bulan terkunci sudah ikut). Tes `tests/test_data.py` memastikan rekap dasbor sama
  persis dengan ringkasan gaji server.
- Penerapan jadwal hanya untuk hari ini dan setelahnya (riwayat tidak berubah), selalu meminta konfirmasi,
  dan ditolak server untuk bulan yang gajinya sudah dikunci.

## Struktur
```
app.py          halaman (alur: sesi -> data -> filter/KPI -> grafik -> rekomendasi jadwal)
khp/api.py      klien HTTP ke API (baca data, terapkan jadwal, pesan galat)
khp/auth.py     token dari ?token= -> memori sesi
khp/data.py     payload API -> tabel pandas (murni, diuji)
khp/roster.py   profil ketepatan + penyusun jadwal yang adil (murni, diuji)
khp/theme.py    warna terang/gelap + CSS     khp/plotting.py  pembantu grafik     khp/components.py  tabel HTML
tests/          pytest (sinkron dengan server, roster, klien API, uji halaman)
```

## Menjalankan lokal
```bash
# 1. jalankan backend (lihat README utama): npm run dev  -> API di http://localhost:4000
# 2. ambil token dasbor (login owner dulu, lalu minta token):
curl -s -X POST localhost:4000/api/v1/auth/login -H 'content-type: application/json' \
     -d '{"username":"owner","password":"<DEMO_PASSWORD>"}'            # salin "token"
curl -s -X POST localhost:4000/api/v1/auth/dashboard-token -H "Authorization: Bearer <token-login>"
# 3. jalankan dasbor
cd dashboard && pip install -r requirements-dev.txt
KHP_API_URL=http://localhost:4000/api/v1 streamlit run app.py
# 4. buka http://localhost:8501/?token=<token-dasbor>&theme=light
```
Tes: `cd dashboard && python -m pytest -q`.

## Deploy (Streamlit Community Cloud)
Repo `AchmadGibran/JejakShift-KHP`, branch `main`, **Main file path: `dashboard/app.py`**.
Secrets: hanya `KHP_API_URL` (lihat `.streamlit/secrets.toml.example`). Hapus `KHP_USERNAME` / `KHP_PASSWORD`
bila masih ada. Di Vercel (frontend) isi `VITE_DASHBOARD_URL` dengan alamat dasbor ini.

## Mengubah dasbor
- Grafik atau KPI baru: `app.py`. Aturan penjadwalan: `khp/roster.py` (tambahkan tes di `tests/test_roster.py`).
- Kolom data baru: tambahkan di backend `reportService.dashboard`, lalu di `khp/data.py`. Jangan menghitung ulang aturan gaji di Python.
