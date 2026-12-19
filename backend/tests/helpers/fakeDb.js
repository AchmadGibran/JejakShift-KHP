// Database TIRUAN dalam memori untuk tes layanan (bukan PostgreSQL asli). Mengenali hanya SQL yang dipakai layanan.
const db = {};
const reset = () =>
  Object.assign(db, {
    users: {},
    schedules: [],
    attendance: [],
    rules: {},
    sessions: [],
    messages: [],
    snapshots: [],
    audit: [],
    seq: 1,
  });
reset();
// Spasi di sekitar = , ( ) diabaikan agar format SQL tidak memengaruhi pencocokan.
const norm = (t) =>
  t
    .replace(/\s+/g, ' ')
    .replace(/\s*([=(),])\s*/g, '$1')
    .trim();
const same = (a, b) => String(a) === String(b);

async function query(text, p = []) {
  const t = norm(text);
  const is = (prefix) => t.startsWith(norm(prefix));
  const has = (part) => t.includes(norm(part));
  if (is('SELECT id, role, name, is_active'))
    return { rows: db.users[p[0]] ? [db.users[p[0]]] : [] };
  if (is("SELECT id FROM users WHERE id=$1 AND role='employee'")) {
    const u = db.users[p[0]];
    return { rows: u && u.role === 'employee' ? [u] : [] };
  }
  if (is('UPDATE users SET session_id=$2 WHERE id=$1')) {
    if (db.users[p[0]]) db.users[p[0]].session_id = p[1];
    return { rows: [], rowCount: 1 };
  }
  if (is('UPDATE users SET session_id=$3 WHERE id=$1 AND session_id=$2')) {
    const u = db.users[p[0]];
    if (u && u.session_id === p[1]) u.session_id = p[2];
    return { rows: [], rowCount: u ? 1 : 0 };
  }
  if (has('FROM rules'))
    return { rows: Object.entries(db.rules).map(([key, value]) => ({ key, value })) };
  if (is('SELECT s.work_date, sh.id'))
    return {
      rows: db.schedules
        .filter((s) => s.user_id === p[0] && [p[1], p[2]].includes(s.work_date))
        .map((s) => ({ work_date: s.work_date, ...s.shift })),
    };
  if (is('SELECT sh.* FROM schedules')) {
    const s = db.schedules.find((x) => x.user_id === p[0] && x.work_date === p[1]);
    return { rows: s ? [s.shift] : [] };
  }
  if (is('SELECT 1 FROM payroll_snapshots')) {
    const r = db.snapshots.filter((s) => s.month === p[0]);
    return { rows: r.slice(0, 1), rowCount: r.length ? 1 : 0 };
  }
  if (is('INSERT INTO audit_log')) {
    db.audit.push({ action: p[1], entity: p[2], entity_id: p[3] });
    return { rows: [] };
  }
  if (is('SELECT a.*, sh.start_time, sh.end_time, sh.crosses_midnight FROM attendance a')) {
    const a = db.attendance.find((x) => x.id === p[0]);
    const sh = a && db.schedules.map((x) => x.shift).find((s) => s && s.id === a.shift_id);
    return { rows: a ? [{ ...(sh || {}), ...a }] : [] };
  }
  if (is('SELECT a.*, sh.start_time, sh.end_time FROM attendance a')) {
    const shiftOf = (id) => db.schedules.map((x) => x.shift).find((sh) => sh && sh.id === id) || {};
    return {
      rows: db.attendance
        .filter(
          (a) =>
            a.user_id === p[0] &&
            [p[1], p[2]].includes(a.work_date) &&
            (!has('check_out_at IS NULL') || !a.check_out_at),
        )
        .sort((x, y) => (x.work_date < y.work_date ? 1 : -1))
        .map((a) => ({
          ...a,
          start_time: shiftOf(a.shift_id).start_time,
          end_time: shiftOf(a.shift_id).end_time,
        })),
    };
  }
  if (
    is('SELECT * FROM attendance WHERE user_id=$1 AND work_date IN') &&
    has('check_out_at IS NULL')
  )
    return {
      rows: db.attendance
        .filter((a) => a.user_id === p[0] && [p[1], p[2]].includes(a.work_date) && !a.check_out_at)
        .sort((x, y) => (x.work_date < y.work_date ? 1 : -1))
        .slice(0, 1),
    };
  if (is('SELECT * FROM attendance WHERE user_id=$1 AND work_date IN'))
    return {
      rows: db.attendance
        .filter((a) => a.user_id === p[0] && [p[1], p[2]].includes(a.work_date))
        .sort((x, y) => (x.work_date < y.work_date ? 1 : -1)),
    };
  if (
    is('SELECT * FROM attendance WHERE user_id=$1 AND work_date=$2') ||
    is('SELECT check_in_at FROM attendance')
  )
    return { rows: db.attendance.filter((a) => a.user_id === p[0] && a.work_date === p[1]) };
  if (is('SELECT check_in_at, in_lat'))
    return {
      rows: db.attendance
        .filter((a) => a.user_id === p[0] && a.check_in_at < p[1] && a.in_lat != null)
        .sort((x, y) => y.check_in_at - x.check_in_at)
        .slice(0, 1),
    };
  if (is('INSERT INTO attendance') && has('source, corrected_by')) {
    let r = db.attendance.find((a) => a.user_id === p[0] && a.work_date === p[1]);
    const vals = {
      shift_id: p[2],
      check_in_at: p[3],
      check_out_at: p[4],
      late_minutes: p[5],
      ai_status: 'ok',
      is_suspicious: false,
      ai_reasons: [],
      owner_review: 'valid',
      review_note: p[6],
      source: 'manual',
      corrected_by: p[7],
    };
    if (r) Object.assign(r, vals);
    else {
      r = { id: `a${db.seq++}`, user_id: p[0], work_date: p[1], in_lat: null, ...vals };
      db.attendance.push(r);
    }
    return { rows: [r] };
  }
  if (is('INSERT INTO attendance')) {
    const r = {
      id: `a${db.seq++}`,
      user_id: p[0],
      work_date: p[1],
      shift_id: p[2],
      check_in_at: p[3],
      check_out_at: null,
      late_minutes: p[4],
      in_lat: p[5],
      in_lng: p[6],
      in_accuracy_m: p[7],
      device_id: p[9] ?? null,
      ai_status: 'pending',
      is_suspicious: false,
      ai_reasons: [],
      source: 'self',
    };
    db.attendance.push(r);
    return { rows: [r] };
  }
  if (is('UPDATE attendance SET ai_status')) {
    const r = db.attendance.find((a) => a.id === p[0]);
    Object.assign(r, {
      ai_status: p[1],
      is_suspicious: p[2],
      ai_score: p[3],
      ai_reasons: JSON.parse(p[4]),
      in_distance_m: p[5],
      in_radius: p[6],
    });
    return { rows: [r] };
  }
  if (is('UPDATE attendance SET check_out_at')) {
    const r = db.attendance.find((a) => a.id === p[0]);
    r.check_out_at = p[1];
    return { rows: [r] };
  }
  // chatbot
  if (is('SELECT id FROM chat_sessions WHERE id=$1 AND user_id=$2'))
    return { rows: db.sessions.filter((s) => s.id === p[0] && s.user_id === p[1]) };
  if (is('INSERT INTO chat_sessions')) {
    const s = { id: `s${db.seq++}`, user_id: p[0] };
    db.sessions.push(s);
    return { rows: [s] };
  }
  if (is('SELECT role, content FROM chat_messages'))
    return {
      rows: db.messages
        .filter((m) => m.session_id === p[0] && m.status !== 'error')
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content })),
    };
  if (is('INSERT INTO chat_messages')) {
    db.messages.push({ session_id: p[0], role: p[1], content: p[2], status: p[3] });
    return { rows: [] };
  }
  throw new Error(`fakeDb: SQL tak dikenal: ${t.slice(0, 80)}`);
}
module.exports = {
  query,
  tx: async (fn) => fn({ query }),
  close: async () => {},
  getPool: () => ({}),
  db,
  reset,
  same,
};
