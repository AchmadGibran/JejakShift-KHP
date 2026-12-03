-- Koreksi presensi oleh owner + penguncian (snapshot) gaji bulanan
ALTER TABLE attendance ADD COLUMN source text NOT NULL DEFAULT 'self' CHECK (source IN ('self', 'manual'));
ALTER TABLE attendance ADD COLUMN corrected_by uuid REFERENCES users (id);

CREATE TABLE payroll_snapshots (
  month char(7) NOT NULL,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  finalized_at timestamptz NOT NULL DEFAULT now(),
  finalized_by uuid REFERENCES users (id),
  PRIMARY KEY (month, user_id)
);
