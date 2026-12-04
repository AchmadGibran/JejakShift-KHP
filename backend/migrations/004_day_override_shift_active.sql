-- Penetapan status harian oleh owner (izin/sakit/alpa) + shift dapat dinonaktifkan tanpa menghapus riwayat
CREATE TABLE day_overrides (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  work_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('izin', 'sakit', 'alpa')),
  note text NOT NULL,
  set_by uuid REFERENCES users (id),
  set_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, work_date)
);
ALTER TABLE shifts ADD COLUMN is_active boolean NOT NULL DEFAULT true;
