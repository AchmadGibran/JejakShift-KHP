CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'employee')),
  password_hash text NOT NULL,
  base_salary integer NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username_lower_uq ON users (lower(username));

CREATE TABLE shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  crosses_midnight boolean NOT NULL DEFAULT false
);

CREATE TABLE schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  work_date date NOT NULL,
  shift_id uuid NOT NULL REFERENCES shifts (id),
  UNIQUE (user_id, work_date)
);
CREATE INDEX schedules_work_date_idx ON schedules (work_date);

CREATE TABLE attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  work_date date NOT NULL,
  shift_id uuid REFERENCES shifts (id),
  check_in_at timestamptz NOT NULL,
  check_out_at timestamptz,
  late_minutes integer NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
  in_lat double precision, in_lng double precision, in_accuracy_m double precision,
  out_lat double precision, out_lng double precision, out_accuracy_m double precision,
  user_agent text,
  ai_status text NOT NULL DEFAULT 'pending' CHECK (ai_status IN ('pending', 'ok', 'unavailable')),
  is_suspicious boolean NOT NULL DEFAULT false,
  ai_score numeric,
  ai_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_checked_at timestamptz,
  owner_review text CHECK (owner_review IN ('valid', 'invalid')),
  review_note text,
  UNIQUE (user_id, work_date)
);
CREATE INDEX attendance_user_date_idx ON attendance (user_id, work_date);

CREATE TABLE requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('izin', 'sakit', 'kasbon')),
  start_date date,
  end_date date,
  reason text NOT NULL,
  amount integer CHECK (amount IS NULL OR amount > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by uuid REFERENCES users (id),
  decided_at timestamptz,
  decision_note text,
  deduct_month char(7),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX requests_status_type_idx ON requests (status, type);

CREATE TABLE rules (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES users (id)
);

CREATE TABLE chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chat_messages (
  id bigserial PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES chat_sessions (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  status text NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'refused', 'error')),
  latency_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_session_idx ON chat_messages (session_id, id);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  user_id uuid REFERENCES users (id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  detail jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
