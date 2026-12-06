-- Pengerasan keamanan & persiapan Supabase/serverless.

-- 1) Sesi lama tidak berlaku lagi setelah kata sandi diganti (dibandingkan dengan waktu terbit token).
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz NOT NULL DEFAULT now();

-- 2) Hitungan rate limit bersama (fungsi serverless berjalan di banyak instans, memori tidak dibagi).
CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_reset_idx ON rate_limits (reset_at);

-- 3) Indeks untuk kueri yang sering dipakai (daftar pengajuan & laporan bulanan).
CREATE INDEX IF NOT EXISTS requests_user_created_idx ON requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS attendance_work_date_idx ON attendance (work_date);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log (created_at DESC);

-- 4) Supabase membuka skema public lewat Data API (PostgREST). Aplikasi ini TIDAK memakainya, jadi semua tabel
--    dikunci dengan RLS tanpa policy: anon/authenticated tidak bisa membaca/menulis apa pun lewat API itu.
--    Backend tetap bisa mengakses karena terhubung sebagai pemilik tabel (pemilik melewati RLS).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'shifts', 'schedules', 'attendance', 'requests', 'rules', 'chat_sessions', 'chat_messages',
    'audit_log', 'payroll_snapshots', 'day_overrides', 'rate_limits', 'schema_migrations'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  -- Peran bawaan Supabase; di PostgreSQL lokal peran ini tidak ada sehingga dilewati.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
  END IF;
END $$;
