-- Gaji per hari kerja menggantikan gaji pokok bulanan: gaji bulan = gaji harian x jumlah hari terjadwal.
ALTER TABLE users ADD COLUMN daily_wage integer NOT NULL DEFAULT 0 CHECK (daily_wage >= 0);
-- Pindahan data lama (perkiraan 26 hari kerja, dibulatkan ke Rp5.000); owner dapat menyesuaikan di menu Karyawan.
UPDATE users SET daily_wage = (ROUND(base_salary / 26.0 / 5000.0) * 5000)::integer WHERE base_salary > 0;
ALTER TABLE users DROP COLUMN base_salary;
UPDATE rules SET value = '"daily_wage"'::jsonb WHERE key = 'absence_deduction_mode' AND value = '"daily_prorata"'::jsonb;
