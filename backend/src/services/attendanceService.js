const { query } = require('../db/pool');
const { getRules } = require('./rulesService');
const { isMonthLocked } = require('./payrollService');
const ai = require('./aiService');
const E = require('../lib/errors');
const T = require('../lib/time');
const { haversineKm } = require('../lib/geo');
const { logAudit } = require('../lib/audit');

/** Murni: pilih tanggal kerja & shift yang jendela presensinya mencakup `now`. */
function resolveCheckInTarget(now, candidates, rules) {
  if (!candidates.length) return { error: 'NO_SCHEDULE' };
  for (const c of candidates) {
    const { start, end } = T.shiftBounds(c.workDate, c.shift);
    const opens = new Date(start.getTime() - rules.checkin_window_before_min * 60000);
    if (now >= opens && now <= end) return { workDate: c.workDate, shift: c.shift, start, end };
  }
  return { error: 'OUTSIDE_CHECKIN_WINDOW', candidate: candidates[0] };
}

const hm = (t) => String(t).slice(0, 5);

async function loadCandidates(userId, now) {
  const today = T.witaDate(now);
  const { rows } = await query(
    `SELECT s.work_date, sh.id, sh.name, sh.start_time, sh.end_time, sh.crosses_midnight
       FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
      WHERE s.user_id = $1 AND s.work_date IN ($2, $3) ORDER BY s.work_date DESC`,
    [userId, today, T.addDays(today, -1)],
  );
  return rows.map((r) => ({ workDate: r.work_date, shift: r })).sort((a, b) => (a.workDate === today ? -1 : 1) - (b.workDate === today ? -1 : 1));
}

async function today(userId, now = new Date()) {
  const rules = await getRules();
  const cands = await loadCandidates(userId, now);
  const target = resolveCheckInTarget(now, cands, rules);
  const t = T.witaDate(now);
  let workDate; let shown; let attendance = null;
  if (!target.error) { workDate = target.workDate; shown = target; }
  else {
    // Di luar jendela masuk: bila masih ada presensi yang belum keluar (mis. shift malam lewat 00:00), tampilkan itu.
    const { rows: open } = await query(
      `SELECT * FROM attendance WHERE user_id=$1 AND work_date IN ($2,$3) AND check_out_at IS NULL ORDER BY work_date DESC LIMIT 1`,
      [userId, t, T.addDays(t, -1)],
    );
    if (open[0]) { attendance = open[0]; workDate = attendance.work_date; shown = cands.find((c) => c.workDate === workDate); }
    else { shown = cands.find((c) => c.workDate === t); workDate = shown?.workDate; }
  }
  if (workDate && !attendance) {
    const { rows } = await query('SELECT * FROM attendance WHERE user_id=$1 AND work_date=$2', [userId, workDate]);
    attendance = rows[0] || null;
  }
  const s = shown?.shift;
  return {
    serverTime: now.toISOString(), workDate: workDate || null,
    shift: s ? { id: s.id, name: s.name, startTime: hm(s.start_time), endTime: hm(s.end_time) } : null,
    attendance,
    lateAbsentMin: rules.late_absent_min,
    lateToleranceMin: rules.late_tolerance_min,
    canCheckIn: !target.error && !attendance,
    canCheckOut: !!attendance && !attendance.check_out_at,
    reason: target.error || null,
  };
}

const coords = (b) => ({ lat: b.lat ?? null, lng: b.lng ?? null, acc: b.accuracy ?? null });

/** Lokasi wajib: tanpa koordinat, jarak ke kedai tidak bisa diperiksa. */
function requireLocation(body) {
  if (body.lat == null || body.lng == null) {
    throw E.unprocessable('LOCATION_REQUIRED', 'Lokasi wajib aktif untuk presensi. Nyalakan GPS/lokasi dan izinkan akses lokasi di browser, lalu coba lagi.');
  }
}

async function checkIn(user, body, userAgent, now = new Date()) {
  requireLocation(body);
  const rules = await getRules();
  const cands = await loadCandidates(user.id, now);
  const target = resolveCheckInTarget(now, cands, rules);
  if (target.error === 'NO_SCHEDULE') throw E.unprocessable('NO_SCHEDULE', 'Kamu tidak punya jadwal shift hari ini. Hubungi owner.');
  if (target.error) {
    const s = target.candidate.shift;
    throw E.unprocessable('OUTSIDE_CHECKIN_WINDOW',
      `Presensi masuk untuk shift ${s.name} (${hm(s.start_time)}–${hm(s.end_time)} WITA) dibuka ${rules.checkin_window_before_min} menit sebelum shift dimulai sampai shift selesai.`);
  }
  const dup = await query('SELECT check_in_at FROM attendance WHERE user_id=$1 AND work_date=$2', [user.id, target.workDate]);
  if (dup.rows[0]) throw E.conflict('ALREADY_CHECKED_IN', `Kamu sudah presensi masuk hari ini pukul ${T.formatWitaTime(dup.rows[0].check_in_at)} WITA.`);

  const late = Math.max(0, Math.floor((now - target.start) / 60000));
  const c = coords(body);
  let row;
  try {
    ({ rows: [row] } = await query(
      `INSERT INTO attendance (user_id, work_date, shift_id, check_in_at, late_minutes, in_lat, in_lng, in_accuracy_m, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [user.id, target.workDate, target.shift.id, now, late, c.lat, c.lng, c.acc, (userAgent || '').slice(0, 300)],
    ));
  } catch (e) {
    if (e.code === '23505') throw E.conflict('ALREADY_CHECKED_IN', 'Kamu sudah presensi masuk hari ini.');
    throw e;
  }
  const analysis = await analyzeAndStore(row, target.start, rules);
  return { attendance: analysis.row, ai: { status: analysis.status, message: analysis.message || null }, lateMinutes: late };
}

async function analyzeAndStore(att, shiftStart, rules) {
  const { rows: prev } = await query(
    `SELECT check_in_at, in_lat, in_lng FROM attendance
      WHERE user_id=$1 AND check_in_at < $2 AND in_lat IS NOT NULL ORDER BY check_in_at DESC LIMIT 1`,
    [att.user_id, att.check_in_at],
  );
  const req = {
    attendanceId: att.id, employeeId: att.user_id,
    checkInAt: new Date(att.check_in_at).toISOString(), shiftStart: shiftStart.toISOString(),
    lateMinutes: att.late_minutes, lat: att.in_lat, lng: att.in_lng, accuracyM: att.in_accuracy_m,
    previous: prev[0] ? { checkInAt: new Date(prev[0].check_in_at).toISOString(), lat: prev[0].in_lat, lng: prev[0].in_lng } : null,
  };
  const geofence = { enabled: rules.geofence_enabled, lat: rules.geofence_lat, lng: rules.geofence_lng, radiusM: rules.geofence_radius_m };
  const out = await ai.analyze(req, { geofence });
  const r = out.result;
  // Geofence dihitung lokal (berlaku juga bila AI remote tidak membawa data area kedai / sedang tidak tersedia).
  const reasons = new Set(r?.reasons || []);
  let distanceM = null;
  let inRadius = null;
  if (geofence.enabled && att.in_lat != null) {
    distanceM = Math.round(haversineKm(geofence.lat, geofence.lng, att.in_lat, att.in_lng) * 1000);
    inRadius = distanceM <= geofence.radiusM;
    if (!inRadius) reasons.add('OUTSIDE_GEOFENCE');
  }
  const suspicious = !!r?.isSuspicious || reasons.size > 0;
  const score = r?.score ?? (reasons.size ? 0.45 : null);
  const { rows: [row] } = await query(
    `UPDATE attendance SET ai_status=$2, is_suspicious=$3, ai_score=$4, ai_reasons=$5, in_distance_m=$6, in_radius=$7, ai_checked_at=now() WHERE id=$1 RETURNING *`,
    [att.id, out.status, suspicious, score, JSON.stringify([...reasons]), distanceM, inRadius],
  );
  return { ...out, row };
}

async function checkOut(user, body, now = new Date()) {
  requireLocation(body);
  const t = T.witaDate(now);
  const { rows } = await query(
    `SELECT * FROM attendance WHERE user_id=$1 AND work_date IN ($2,$3) ORDER BY work_date DESC`,
    [user.id, t, T.addDays(t, -1)],
  );
  const open = rows.find((r) => !r.check_out_at);
  if (!open) {
    if (rows.length) throw E.conflict('ALREADY_CHECKED_IN', `Kamu sudah presensi keluar pukul ${T.formatWitaTime(rows[0].check_out_at)} WITA.`);
    throw E.conflict('NOT_CHECKED_IN', 'Kamu belum presensi masuk, jadi belum bisa presensi keluar.');
  }
  const c = coords(body);
  const { rows: [row] } = await query(
    'UPDATE attendance SET check_out_at=$2, out_lat=$3, out_lng=$4, out_accuracy_m=$5 WHERE id=$1 RETURNING *',
    [open.id, now, c.lat, c.lng, c.acc],
  );
  return row;
}

/** Koreksi/pengisian presensi oleh owner (alasan wajib, tercatat di audit_log, ditandai source='manual'). */
async function manualCorrection(owner, b, now = new Date()) {
  const bad = (field, message) => E.validation(message, [{ field, message }]);
  if (b.workDate > T.witaDate(now)) throw bad('workDate', 'Tanggal koreksi tidak boleh di masa depan.');
  if (await isMonthLocked(b.workDate.slice(0, 7))) throw E.conflict('MONTH_LOCKED', 'Gaji bulan ini sudah dikunci. Buka kunci dulu untuk mengoreksi presensi.');
  const emp = await query("SELECT id FROM users WHERE id=$1 AND role='employee'", [b.userId]);
  if (!emp.rows[0]) throw E.notFound('Karyawan tidak ditemukan.');
  const { rows: [shift] } = await query(
    'SELECT sh.* FROM schedules s JOIN shifts sh ON sh.id=s.shift_id WHERE s.user_id=$1 AND s.work_date=$2', [b.userId, b.workDate]);
  if (!shift) throw E.unprocessable('NO_SCHEDULE', 'Karyawan tidak punya jadwal pada tanggal itu. Atur jadwal dulu.');
  const inMin = T.parseHM(b.checkInTime);
  const inAt = T.witaToUtc(b.workDate, inMin);
  let outAt = null;
  if (b.checkOutTime) {
    let m = T.parseHM(b.checkOutTime);
    if (m <= inMin) m += 1440; // keluar melewati tengah malam
    outAt = T.witaToUtc(b.workDate, m);
  }
  const late = Math.max(0, Math.floor((inAt - T.shiftBounds(b.workDate, shift).start) / 60000));
  const { rows: [row] } = await query(
    `INSERT INTO attendance (user_id, work_date, shift_id, check_in_at, check_out_at, late_minutes, ai_status, is_suspicious, ai_reasons,
                             owner_review, review_note, source, corrected_by, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6,'ok',false,'[]'::jsonb,'valid',$7,'manual',$8,'Koreksi owner')
     ON CONFLICT (user_id, work_date) DO UPDATE SET shift_id=EXCLUDED.shift_id, check_in_at=EXCLUDED.check_in_at,
       check_out_at=EXCLUDED.check_out_at, late_minutes=EXCLUDED.late_minutes, ai_status='ok', is_suspicious=false, ai_score=NULL,
       ai_reasons='[]'::jsonb, owner_review='valid', review_note=EXCLUDED.review_note, source='manual', corrected_by=EXCLUDED.corrected_by
     RETURNING *`,
    [b.userId, b.workDate, shift.id, inAt, outAt, late, b.note, owner.id],
  );
  await logAudit(null, owner.id, 'manual_attendance', 'attendance', row.id, { userId: b.userId, workDate: b.workDate, checkInTime: b.checkInTime, checkOutTime: b.checkOutTime || null, note: b.note });
  return row;
}

async function reanalyze(id) {
  const { rows: [att] } = await query('SELECT a.*, sh.start_time, sh.end_time, sh.crosses_midnight FROM attendance a LEFT JOIN shifts sh ON sh.id=a.shift_id WHERE a.id=$1', [id]);
  if (!att) throw E.notFound('Data presensi tidak ditemukan.');
  const start = att.start_time ? T.shiftBounds(att.work_date, att).start : new Date(att.check_in_at);
  return analyzeAndStore(att, start, await getRules());
}

module.exports = { resolveCheckInTarget, today, checkIn, checkOut, manualCorrection, reanalyze };
