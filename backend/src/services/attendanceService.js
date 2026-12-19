'use strict';

const { query } = require('../db/pool');
const { getRules } = require('./rulesService');
const { assertMonthOpen } = require('./payrollService');
const config = require('../config');
const ai = require('./aiService');
const errors = require('../lib/errors');
const time = require('../lib/time');
const { haversineKm } = require('../lib/geo');
const { logAudit } = require('../lib/audit');

const hm = (value) => String(value).slice(0, 5);

/** Presensi keluar masih diterima sampai 4 jam setelah shift selesai; lewat itu owner yang mengoreksi. */
const CHECKOUT_GRACE_MIN = 240;

/** Batas akhir presensi keluar untuk satu baris presensi (butuh start_time/end_time shift). */
const checkoutDeadline = (row) =>
  row.start_time
    ? new Date(time.shiftBounds(row.work_date, row).end.getTime() + CHECKOUT_GRACE_MIN * 60000)
    : null;

/** Bentuk respons presensi untuk API (camelCase). */
const toAttendanceDto = (row) =>
  row && {
    id: row.id,
    userId: row.user_id,
    employeeName: row.employee_name,
    workDate: row.work_date,
    shiftName: row.shift_name,
    checkInAt: row.check_in_at,
    checkOutAt: row.check_out_at,
    lateMinutes: row.late_minutes,
    inLat: row.in_lat,
    inLng: row.in_lng,
    inAccuracyM: row.in_accuracy_m,
    inDistanceM: row.in_distance_m ?? null,
    inRadius: row.in_radius ?? null,
    hasLocation: row.in_lat != null,
    aiStatus: row.ai_status,
    isSuspicious: row.is_suspicious,
    aiScore: row.ai_score,
    aiReasons: row.ai_reasons,
    ownerReview: row.owner_review,
    reviewNote: row.review_note,
    source: row.source || 'self',
  };

/**
 * Jendela presensi masuk satu shift: dibuka `checkin_window_before_min` sebelum shift dimulai dan ditutup
 * saat keterlambatan mencapai batas alpa (`late_absent_min`), atau saat shift selesai bila lebih dulu.
 * Datang setelah batas itu sudah pasti alpa, jadi presensi tidak lagi dibuka agar catatan tidak menyesatkan.
 */
function checkinWindowOf(workDate, shift, rules) {
  const { start, end } = time.shiftBounds(workDate, shift);
  const opens = new Date(start.getTime() - rules.checkin_window_before_min * 60000);
  const closes = new Date(Math.min(end.getTime(), start.getTime() + rules.late_absent_min * 60000));
  return { start, end, opens, closes };
}

/** Murni: pilih tanggal kerja & shift yang jendela presensinya mencakup `now`. */
function resolveCheckInTarget(now, candidates, rules) {
  if (!candidates.length) return { error: 'NO_SCHEDULE' };
  for (const candidate of candidates) {
    const { start, end, opens, closes } = checkinWindowOf(
      candidate.workDate,
      candidate.shift,
      rules,
    );
    if (now >= opens && now < closes)
      return { workDate: candidate.workDate, shift: candidate.shift, start, end, closes };
  }
  // Shift hari ini (atau kemarin bila hari ini kosong) yang jendelanya sudah tertutup tetapi shiftnya
  // masih berjalan: alasannya dibedakan agar karyawan tahu presensi ditutup karena batas alpa.
  const closed = candidates.find((c) => {
    const w = checkinWindowOf(c.workDate, c.shift, rules);
    return now >= w.closes && now < w.end;
  });
  if (closed) {
    const w = checkinWindowOf(closed.workDate, closed.shift, rules);
    return { error: 'CHECKIN_CLOSED', candidate: closed, closes: w.closes };
  }
  return { error: 'OUTSIDE_CHECKIN_WINDOW', candidate: candidates[0] };
}

/** Jadwal hari ini dan kemarin (shift malam bisa berakhir lewat tengah malam); hari ini didahulukan. */
async function loadCandidates(userId, now) {
  const today = time.witaDate(now);
  const { rows } = await query(
    `SELECT s.work_date, sh.id, sh.name, sh.start_time, sh.end_time, sh.crosses_midnight
       FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
      WHERE s.user_id = $1 AND s.work_date IN ($2, $3) ORDER BY s.work_date DESC`,
    [userId, today, time.addDays(today, -1)],
  );
  return rows
    .map((row) => ({ workDate: row.work_date, shift: row }))
    .sort((a, b) => (a.workDate === today ? -1 : 1) - (b.workDate === today ? -1 : 1));
}

/** Status presensi karyawan untuk Beranda: shift aktif, presensi, dan tombol mana yang boleh ditekan. */
async function today(userId, now = new Date()) {
  const rules = await getRules();
  const candidates = await loadCandidates(userId, now);
  const target = resolveCheckInTarget(now, candidates, rules);
  const todayDate = time.witaDate(now);

  let workDate;
  let shown;
  let attendance = null;
  if (!target.error) {
    workDate = target.workDate;
    shown = target;
  } else {
    // Di luar jendela masuk: bila masih ada presensi yang belum keluar (mis. shift malam), tampilkan itu.
    const { rows: openRows } = await query(
      `SELECT a.*, sh.start_time, sh.end_time FROM attendance a LEFT JOIN shifts sh ON sh.id = a.shift_id
        WHERE a.user_id = $1 AND a.work_date IN ($2, $3) AND a.check_out_at IS NULL
        ORDER BY a.work_date DESC`,
      [userId, todayDate, time.addDays(todayDate, -1)],
    );
    // Presensi yang lupa ditutup hanya ditawarkan selama masih dalam batas presensi keluar.
    const open = openRows.filter((row) => {
      const deadline = checkoutDeadline(row);
      return !deadline || now <= deadline;
    });
    if (open[0]) {
      attendance = open[0];
      workDate = attendance.work_date;
      shown = candidates.find((c) => c.workDate === workDate);
    } else {
      // Shift malam kemarin yang presensinya sudah ditutup tetap ditampilkan bila hari ini tidak ada jadwal.
      shown =
        candidates.find((c) => c.workDate === todayDate) ||
        (target.error === 'CHECKIN_CLOSED' ? target.candidate : undefined);
      workDate = shown?.workDate;
    }
  }
  if (workDate && !attendance) {
    const { rows } = await query('SELECT * FROM attendance WHERE user_id = $1 AND work_date = $2', [
      userId,
      workDate,
    ]);
    attendance = rows[0] || null;
  }

  const shift = shown?.shift;
  let checkinWindow = null;
  if (shown && workDate) {
    const w = checkinWindowOf(workDate, shift, rules);
    checkinWindow = {
      opensAt: w.opens.toISOString(),
      closesAt: w.closes.toISOString(),
      shiftEndsAt: w.end.toISOString(),
    };
  }
  let reason = target.error || null;
  if ((reason === 'OUTSIDE_CHECKIN_WINDOW' || reason === 'CHECKIN_CLOSED') && checkinWindow) {
    if (attendance) reason = null;
    else if (now < new Date(checkinWindow.opensAt)) reason = 'NOT_OPEN_YET';
    else if (now < new Date(checkinWindow.shiftEndsAt)) reason = 'CHECKIN_CLOSED';
    else reason = 'SHIFT_ENDED';
  }
  return {
    serverTime: now.toISOString(),
    workDate: workDate || null,
    shift: shift
      ? {
          id: shift.id,
          name: shift.name,
          startTime: hm(shift.start_time),
          endTime: hm(shift.end_time),
        }
      : null,
    window: checkinWindow,
    attendance: toAttendanceDto(attendance),
    lateAbsentMin: rules.late_absent_min,
    lateToleranceMin: rules.late_tolerance_min,
    canCheckIn: !target.error && !attendance,
    canCheckOut:
      !!attendance &&
      !attendance.check_out_at &&
      (!checkinWindow ||
        now.getTime() <=
          new Date(checkinWindow.shiftEndsAt).getTime() + CHECKOUT_GRACE_MIN * 60000),
    reason,
  };
}

const coords = (body) => ({
  lat: body.lat ?? null,
  lng: body.lng ?? null,
  acc: body.accuracy ?? null,
});

/** Lokasi wajib: tanpa koordinat, jarak ke kedai tidak bisa diperiksa. */
function requireLocation(body) {
  if (body.lat == null || body.lng == null) {
    throw errors.unprocessable(
      'LOCATION_REQUIRED',
      'Lokasi wajib aktif untuk presensi. Nyalakan GPS dan izinkan akses lokasi di browser, lalu coba lagi.',
    );
  }
}

/** Alasan yang hanya informasi (tidak membuat presensi ditandai untuk ditinjau owner). */
const INFORMATIONAL_REASONS = new Set(['FACE_UNAVAILABLE']);

/** Verifikasi wajah berlaku bila owner menyalakannya DAN akun ini termasuk yang dikenali model. */
const faceCheckApplies = (rules, user) =>
  !!rules.face_check_enabled &&
  !!user?.username &&
  config.ai.faceLabels.includes(String(user.username).toLowerCase());

/** Dipakai endpoint /attendance/today agar aplikasi tahu perlu membuka kamera atau tidak. */
const faceCheckFor = async (user) => faceCheckApplies(await getRules(), user);

/** Ringkasan untuk karyawan (tanpa menyebut siapa yang dikira model) dan alasan untuk owner. */
function summarizeFace(outcome) {
  if (!outcome) return { reason: null, face: { status: 'skipped', confidence: null } };
  if (outcome.status === 'unavailable')
    return {
      reason: 'FACE_UNAVAILABLE',
      face: { status: 'unavailable', confidence: null },
    };
  if (outcome.status === 'invalid')
    return { reason: 'FACE_NOT_DETECTED', face: { status: 'mismatch', confidence: null } };
  const { result } = outcome;
  const reason = ai.faceReasonOf(result);
  return {
    reason,
    face: {
      status: reason ? 'mismatch' : 'matched',
      confidence: Math.round(result.confidence * 100) / 100,
    },
  };
}

/**
 * Menyimpan hasil penandaan AI + jarak geofence. Penandaan tidak pernah menggagalkan presensi.
 * `face`: {selfie, username} bila verifikasi wajah berlaku untuk presensi ini, selain itu null.
 */
async function analyzeAndStore(attendance, shiftStart, rules, face = null) {
  const { rows: previous } = await query(
    `SELECT check_in_at, in_lat, in_lng, device_id FROM attendance
      WHERE user_id = $1 AND check_in_at < $2 AND in_lat IS NOT NULL ORDER BY check_in_at DESC LIMIT 1`,
    [attendance.user_id, attendance.check_in_at],
  );
  const input = {
    attendanceId: attendance.id,
    employeeId: attendance.user_id,
    checkInAt: new Date(attendance.check_in_at).toISOString(),
    shiftStart: shiftStart.toISOString(),
    lateMinutes: attendance.late_minutes,
    lat: attendance.in_lat,
    lng: attendance.in_lng,
    accuracyM: attendance.in_accuracy_m,
    previous: previous[0]
      ? {
          checkInAt: new Date(previous[0].check_in_at).toISOString(),
          lat: previous[0].in_lat,
          lng: previous[0].in_lng,
        }
      : null,
  };
  const geofence = {
    enabled: rules.geofence_enabled,
    lat: rules.geofence_lat,
    lng: rules.geofence_lng,
    radiusM: rules.geofence_radius_m,
  };
  // Analisis lokasi dan verifikasi wajah berjalan bersamaan agar presensi tidak menunggu dua kali.
  const faceJob =
    face && face.selfie
      ? ai.verifyFace({
          attendanceId: attendance.id,
          expectedEmployeeId: face.username,
          imageBase64: face.selfie,
        })
      : null;
  const [outcome, faceOutcome] = await Promise.all([ai.analyze(input, { geofence }), faceJob]);
  const result = outcome.result;

  // Geofence dihitung lokal (tetap berlaku bila layanan AI remote tidak tersedia).
  const reasons = new Set(result?.reasons || []);
  // Hasil wajah dari presensi ini tidak boleh hilang saat owner menganalisis ulang lokasi.
  for (const r of attendance.ai_reasons || []) if (String(r).startsWith('FACE_')) reasons.add(r);
  let faceSummary = null;
  if (face) {
    if (!face.selfie) {
      reasons.add('FACE_NOT_PROVIDED');
      faceSummary = { status: 'skipped', confidence: null };
    } else {
      const s = summarizeFace(faceOutcome);
      if (s.reason) reasons.add(s.reason);
      faceSummary = s.face;
    }
  }
  let distanceM = null;
  let inRadius = null;
  if (geofence.enabled && attendance.in_lat != null) {
    distanceM = Math.round(
      haversineKm(geofence.lat, geofence.lng, attendance.in_lat, attendance.in_lng) * 1000,
    );
    inRadius = distanceM <= geofence.radiusM;
    if (!inRadius) reasons.add('OUTSIDE_GEOFENCE');
  }
  // Perangkat berbeda dari presensi sebelumnya: indikasi titip presensi (akun dipakai orang lain), atau
  // sekadar ganti ponsel/browser. Owner yang memutuskan lewat tinjauan.
  const prevDevice = previous[0]?.device_id;
  if (prevDevice && attendance.device_id && prevDevice !== attendance.device_id) {
    reasons.add('DEVICE_CHANGED');
  }
  const flagged = [...reasons].filter((r) => !INFORMATIONAL_REASONS.has(r));
  const suspicious = !!result?.isSuspicious || flagged.length > 0;
  const score = result?.score ?? (flagged.length ? 0.45 : null);
  const { rows } = await query(
    `UPDATE attendance SET ai_status = $2, is_suspicious = $3, ai_score = $4, ai_reasons = $5,
            in_distance_m = $6, in_radius = $7, ai_checked_at = now()
      WHERE id = $1 RETURNING *`,
    [
      attendance.id,
      outcome.status,
      suspicious,
      score,
      JSON.stringify([...reasons]),
      distanceM,
      inRadius,
    ],
  );
  return { ...outcome, row: rows[0], face: faceSummary };
}

/** `device`: { userAgent, id } dari controller (id = cookie penanda perangkat), atau string user agent. */
async function checkIn(user, body, device, now = new Date()) {
  const { userAgent, id: deviceId } =
    typeof device === 'string' || !device ? { userAgent: device } : device;
  requireLocation(body);
  const rules = await getRules();
  const target = resolveCheckInTarget(now, await loadCandidates(user.id, now), rules);
  if (target.error === 'NO_SCHEDULE') {
    throw errors.unprocessable(
      'NO_SCHEDULE',
      'Kamu tidak punya jadwal shift hari ini. Hubungi owner.',
    );
  }
  if (target.error === 'CHECKIN_CLOSED') {
    const shift = target.candidate.shift;
    throw errors.unprocessable(
      'CHECKIN_CLOSED',
      `Presensi masuk shift ${shift.name} sudah ditutup pukul ${time.formatWitaTime(target.closes)} WITA. ` +
        `Datang ${time.formatDuration(rules.late_absent_min)} atau lebih setelah shift dimulai dihitung alpa. ` +
        'Bila ada alasan, hubungi owner.',
    );
  }
  if (target.error) {
    const shift = target.candidate.shift;
    throw errors.unprocessable(
      'OUTSIDE_CHECKIN_WINDOW',
      `Presensi shift ${shift.name} (${hm(shift.start_time)}–${hm(shift.end_time)} WITA) dibuka ` +
        `${rules.checkin_window_before_min} menit sebelum shift dimulai sampai ` +
        `${time.formatDuration(rules.late_absent_min)} setelahnya.`,
    );
  }

  const duplicate = await query(
    'SELECT check_in_at FROM attendance WHERE user_id = $1 AND work_date = $2',
    [user.id, target.workDate],
  );
  if (duplicate.rows[0]) {
    throw errors.conflict(
      'ALREADY_CHECKED_IN',
      `Kamu sudah presensi masuk hari ini pukul ${time.formatWitaTime(duplicate.rows[0].check_in_at)} WITA.`,
    );
  }

  const lateMinutes = Math.max(0, Math.floor((now - target.start) / 60000));
  const c = coords(body);
  let row;
  try {
    ({
      rows: [row],
    } = await query(
      `INSERT INTO attendance (user_id, work_date, shift_id, check_in_at, late_minutes, in_lat, in_lng, in_accuracy_m, user_agent, device_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        user.id,
        target.workDate,
        target.shift.id,
        now,
        lateMinutes,
        c.lat,
        c.lng,
        c.acc,
        (userAgent || '').slice(0, 300),
        deviceId || null,
      ],
    ));
  } catch (err) {
    if (err.code === '23505')
      throw errors.conflict('ALREADY_CHECKED_IN', 'Kamu sudah presensi masuk hari ini.');
    throw err;
  }
  const analysis = await analyzeAndStore(
    row,
    target.start,
    rules,
    faceCheckApplies(rules, user)
      ? { selfie: body.selfie, username: String(user.username).toLowerCase() }
      : null,
  );
  return {
    attendance: toAttendanceDto(analysis.row),
    ai: { status: analysis.status, message: analysis.message || null },
    face: analysis.face,
    lateMinutes,
  };
}

async function checkOut(user, body, now = new Date()) {
  requireLocation(body);
  const todayDate = time.witaDate(now);
  const { rows } = await query(
    `SELECT a.*, sh.start_time, sh.end_time FROM attendance a LEFT JOIN shifts sh ON sh.id = a.shift_id
      WHERE a.user_id = $1 AND a.work_date IN ($2, $3) ORDER BY a.work_date DESC`,
    [user.id, todayDate, time.addDays(todayDate, -1)],
  );
  const open = rows.find((row) => !row.check_out_at);
  const deadline = open && checkoutDeadline(open);
  if (deadline && now > deadline) {
    throw errors.unprocessable(
      'CHECKOUT_CLOSED',
      `Batas presensi keluar sudah lewat (${CHECKOUT_GRACE_MIN / 60} jam setelah shift selesai). ` +
        'Minta owner mengisi jam keluarmu.',
    );
  }
  if (!open) {
    if (rows.length) {
      throw errors.conflict(
        'ALREADY_CHECKED_OUT',
        `Kamu sudah presensi keluar pukul ${time.formatWitaTime(rows[0].check_out_at)} WITA.`,
      );
    }
    throw errors.conflict(
      'NOT_CHECKED_IN',
      'Kamu belum presensi masuk, jadi belum bisa presensi keluar.',
    );
  }
  const c = coords(body);
  const { rows: updated } = await query(
    'UPDATE attendance SET check_out_at = $2, out_lat = $3, out_lng = $4, out_accuracy_m = $5 WHERE id = $1 RETURNING *',
    [open.id, now, c.lat, c.lng, c.acc],
  );
  return toAttendanceDto(updated[0]);
}

/** Riwayat presensi sebulan. Karyawan hanya melihat miliknya; owner bisa memfilter per karyawan. */
async function list(user, { month = time.witaMonth(), employeeId } = {}) {
  const { first, last } = time.monthRange(month);
  const userId = user.role === 'owner' ? employeeId || null : user.id;
  const { rows } = await query(
    `SELECT a.*, u.name AS employee_name, sh.name AS shift_name
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN shifts sh ON sh.id = a.shift_id
      WHERE a.work_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR a.user_id = $3)
      ORDER BY a.work_date DESC, u.name`,
    [first, last, userId],
  );
  return { month, items: rows.map(toAttendanceDto) };
}

/** Tinjauan owner atas presensi bertanda: valid (diakui) atau invalid (dihitung alpa). */
async function review(owner, id, { review: verdict, note }) {
  const { rows: found } = await query('SELECT work_date FROM attendance WHERE id = $1', [id]);
  if (!found[0]) throw errors.notFound('Data presensi tidak ditemukan.');
  await assertMonthOpen(String(found[0].work_date).slice(0, 7), 'mengubah hasil tinjauan');
  const { rows } = await query(
    'UPDATE attendance SET owner_review = $2, review_note = $3 WHERE id = $1 RETURNING *',
    [id, verdict, note || null],
  );
  await logAudit(null, owner.id, 'review', 'attendance', id, { review: verdict });
  return toAttendanceDto(rows[0]);
}

/** Koreksi/pengisian presensi oleh owner (alasan wajib, tercatat di audit_log, ditandai source='manual'). */
async function manualCorrection(owner, body, now = new Date()) {
  if (body.workDate > time.witaDate(now)) {
    throw errors.validation('Tanggal koreksi tidak boleh di masa depan.', [
      { field: 'workDate', message: 'Tanggal koreksi tidak boleh di masa depan.' },
    ]);
  }
  await assertMonthOpen(body.workDate.slice(0, 7), 'mengoreksi presensi');
  const employee = await query("SELECT id FROM users WHERE id=$1 AND role='employee'", [
    body.userId,
  ]);
  if (!employee.rows[0]) throw errors.notFound('Karyawan tidak ditemukan.');
  const {
    rows: [shift],
  } = await query(
    'SELECT sh.* FROM schedules s JOIN shifts sh ON sh.id = s.shift_id WHERE s.user_id = $1 AND s.work_date = $2',
    [body.userId, body.workDate],
  );
  if (!shift) {
    throw errors.unprocessable(
      'NO_SCHEDULE',
      'Karyawan tidak punya jadwal pada tanggal itu. Atur jadwal dulu.',
    );
  }
  const row = await upsertManualAttendance({ query }, owner, {
    userId: body.userId,
    date: body.workDate,
    shift,
    checkInTime: body.checkInTime,
    checkOutTime: body.checkOutTime,
    note: body.note,
  });
  await logAudit(null, owner.id, 'manual_attendance', 'attendance', row.id, {
    userId: body.userId,
    workDate: body.workDate,
    checkInTime: body.checkInTime,
    checkOutTime: body.checkOutTime || null,
    note: body.note,
  });
  return toAttendanceDto(row);
}

/**
 * Menulis presensi manual (dipakai koreksi presensi & penetapan status "hadir").
 * Jam keluar <= jam masuk dianggap melewati tengah malam. Keterlambatan dihitung dari jam mulai shift.
 */
async function upsertManualAttendance(
  db,
  owner,
  { userId, date, shift, checkInTime, checkOutTime, note },
) {
  const inMinutes = time.parseHM(checkInTime);
  const checkInAt = time.witaToUtc(date, inMinutes);
  let checkOutAt = null;
  if (checkOutTime) {
    let outMinutes = time.parseHM(checkOutTime);
    if (outMinutes <= inMinutes) outMinutes += 1440;
    checkOutAt = time.witaToUtc(date, outMinutes);
  }
  const lateMinutes = Math.max(
    0,
    Math.floor((checkInAt - time.shiftBounds(date, shift).start) / 60000),
  );
  const { rows } = await db.query(
    `INSERT INTO attendance (user_id, work_date, shift_id, check_in_at, check_out_at, late_minutes, ai_status, is_suspicious, ai_reasons,
                             owner_review, review_note, source, corrected_by, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, 'ok', false, '[]'::jsonb, 'valid', $7, 'manual', $8, 'Koreksi owner')
     ON CONFLICT (user_id, work_date) DO UPDATE SET shift_id = EXCLUDED.shift_id, check_in_at = EXCLUDED.check_in_at,
       check_out_at = EXCLUDED.check_out_at, late_minutes = EXCLUDED.late_minutes, ai_status = 'ok', is_suspicious = false,
       ai_score = NULL, ai_reasons = '[]'::jsonb, owner_review = 'valid', review_note = EXCLUDED.review_note,
       source = 'manual', corrected_by = EXCLUDED.corrected_by
     RETURNING *`,
    [userId, date, shift.id, checkInAt, checkOutAt, lateMinutes, note, owner.id],
  );
  return rows[0];
}

async function reanalyze(id) {
  const {
    rows: [attendance],
  } = await query(
    `SELECT a.*, sh.start_time, sh.end_time, sh.crosses_midnight
       FROM attendance a LEFT JOIN shifts sh ON sh.id = a.shift_id WHERE a.id = $1`,
    [id],
  );
  if (!attendance) throw errors.notFound('Data presensi tidak ditemukan.');
  const start = attendance.start_time
    ? time.shiftBounds(attendance.work_date, attendance).start
    : new Date(attendance.check_in_at);
  const result = await analyzeAndStore(attendance, start, await getRules());
  return {
    attendance: toAttendanceDto(result.row),
    ai: { status: result.status, message: result.message || null },
  };
}

module.exports = {
  CHECKOUT_GRACE_MIN,
  faceCheckFor,
  faceCheckApplies,
  resolveCheckInTarget,
  today,
  checkIn,
  checkOut,
  list,
  review,
  manualCorrection,
  upsertManualAttendance,
  reanalyze,
  toAttendanceDto,
};
