-- Satu perangkat aktif per akun karyawan + penanda perangkat berbeda saat presensi.

-- 1) Sesi aktif karyawan. Token membawa `sid`; login baru mengganti nilai ini sehingga sesi di perangkat
--    sebelumnya berakhir. NULL = belum pernah login sejak fitur ini aktif (token lama masih diterima).
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_id uuid;

-- 2) Penanda perangkat (cookie acak httpOnly per browser) yang dipakai saat presensi masuk. Bukan data
--    pribadi: hanya dipakai untuk membandingkan dengan presensi sebelumnya (alasan DEVICE_CHANGED).
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS device_id text;
