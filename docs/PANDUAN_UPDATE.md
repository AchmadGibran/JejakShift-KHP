# Panduan update, push, dan deploy (v5: dasbor tersambung)

Ikuti urut. Jangan lompat. Semua perintah dijalankan di terminal, di folder repo `JejakShift-KHP`.

## A. Pasang file baru ke repo
1. Pastikan repo lokal bersih dan terbaru: `git checkout main && git pull`
2. Buat cabang kerja: `git checkout -b feat/integrasi-dasbor`
3. Ekstrak zip baru **menimpa** isi folder repo (folder `.git` tidak ikut tertimpa, aman).
   Folder `dashboard/` yang lama (`app.py`, `api_client.py`) akan diganti isinya; hapus `dashboard/api_client.py` bila masih ada.
4. Lihat apa yang berubah: `git status` lalu `git diff --stat`. Pastikan TIDAK ada `.env`, `*.crt`, `node_modules`, `secrets.toml`.

## B. Tes di komputer sendiri
```bash
npm ci
npm run format:check && npm run lint
npm test                      # backend 186 tes + frontend 29 tes
npm run build -w frontend
cd dashboard && pip install -r requirements-dev.txt && python -m pytest -q && cd ..   # 23 tes
```
Semua harus hijau. Bila merah, kirim pesan galatnya ke saya, jangan di-push dulu.

## C. Commit dan push
```bash
git add -A
git commit -m "feat: sambungkan dasbor Streamlit ke aplikasi (token dasbor, endpoint /reports/dashboard)"
git push -u origin feat/integrasi-dasbor
```
Buka GitHub → **Compare & pull request** → buat PR ke `main`. Tunggu CI **hijau** (ada job baru `dashboard`). Setelah hijau → **Merge**.

## D. Deploy (urutan penting: backend → dasbor → frontend)
1. **Backend (Vercel `khp-api`)**: merge ke `main` otomatis deploy. Tidak ada migrasi database baru dan `JWT_SECRET` tidak berubah. Cek `https://<backend>/api/v1/health` → `ok`.
2. **Dasbor (Streamlit Community Cloud)**: Manage app → Settings.
   - Repository `AchmadGibran/JejakShift-KHP`, branch `main`, **Main file path `dashboard/app.py`**.
   - Secrets: isi **hanya** `KHP_API_URL = "https://<backend>.vercel.app/api/v1"`. **Hapus** `KHP_USERNAME` dan `KHP_PASSWORD`. Simpan lalu Reboot app.
3. **Frontend (Vercel)**: Settings → Environment Variables → `VITE_DASHBOARD_URL = https://jejakshift-dasbor.streamlit.app` → Redeploy.

## E. Cek setelah deploy
1. Login sebagai owner → menu Dasbor: dasbor muncul langsung, **tanpa form login**, tema ikut terang/gelap.
2. Buka `https://jejakshift-dasbor.streamlit.app/` langsung tanpa token: hanya muncul petunjuk, tidak ada data.
3. Coba "Terapkan ke Jadwal Aplikasi" pada bulan depan, lalu cek menu Karyawan & Jadwal → Jadwal shift. Ubah/rapikan bila perlu.
4. Jangan jalankan `npm run seed` di produksi.

## F. Bila ada masalah
- Dasbor bilang sesi berakhir → klik "Muat ulang dasbor" (token hanya 1 jam).
- Dasbor kosong/galat → cek `KHP_API_URL` (harus https dan berakhir `/api/v1`) dan health backend.
- Iframe diblokir → cek `VITE_DASHBOARD_URL` berawalan `https://` dan CSP di `frontend/vercel.json` mengizinkan `*.streamlit.app` (sudah).
- Ingin membatalkan: di GitHub, **Revert** PR tersebut, lalu deploy ulang.

## G. Untuk tim Data Science
- Satu sumber kode: folder `dashboard/` di repo ini. Undang mi-xel sebagai collaborator (Settings → Collaborators) atau minta dia membuat PR dari fork; keduanya aman karena `main` hanya bisa merge setelah CI hijau.
- Dasbor tidak butuh username/kata sandi. Jangan pernah memberi kata sandi owner ke tim DS atau menaruhnya di Secrets Streamlit.
