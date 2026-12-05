'use strict';

const { query } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');
const attendanceService = require('../services/attendanceService');
const { isMonthLocked } = require('../services/payrollService');

const toDto = (row) =>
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

const checkIn = handler(async (req, res) => {
  const result = await attendanceService.checkIn(req.user, req.body, req.headers['user-agent']);
  ok(
    res,
    { attendance: toDto(result.attendance), ai: result.ai, lateMinutes: result.lateMinutes },
    null,
    201,
  );
});

const checkOut = handler(async (req, res) => {
  ok(res, toDto(await attendanceService.checkOut(req.user, req.body)));
});

const today = handler(async (req, res) => {
  const state = await attendanceService.today(req.user.id);
  ok(res, { ...state, attendance: toDto(state.attendance) });
});

const list = handler(async (req, res) => {
  const month = req.query.month || time.witaMonth();
  const { first, last } = time.monthRange(month);
  const userId = req.user.role === 'owner' ? req.query.employeeId || null : req.user.id;
  const { rows } = await query(
    `SELECT a.*, u.name AS employee_name, sh.name AS shift_name
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN shifts sh ON sh.id = a.shift_id
      WHERE a.work_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR a.user_id = $3)
      ORDER BY a.work_date DESC, u.name`,
    [first, last, userId],
  );
  ok(res, rows.map(toDto), { month, count: rows.length });
});

const manual = handler(async (req, res) => {
  ok(res, toDto(await attendanceService.manualCorrection(req.user, req.body)), null, 201);
});

const review = handler(async (req, res) => {
  const { rows: [cur] } = await query('SELECT work_date FROM attendance WHERE id = $1', [req.params.id]);
  if (!cur) throw errors.notFound('Data presensi tidak ditemukan.');
  if (await isMonthLocked(String(cur.work_date).slice(0, 7))) {
    throw errors.conflict('MONTH_LOCKED', 'Gaji bulan ini sudah dikunci. Buka kunci dulu untuk mengubah hasil tinjauan.');
  }
  const { rows } = await query(
    'UPDATE attendance SET owner_review = $2, review_note = $3 WHERE id = $1 RETURNING *',
    [req.params.id, req.body.review, req.body.note || null],
  );
  if (!rows[0]) throw errors.notFound('Data presensi tidak ditemukan.');
  await logAudit(null, req.user.id, 'review', 'attendance', req.params.id, {
    review: req.body.review,
  });
  ok(res, toDto(rows[0]));
});

const analyze = handler(async (req, res) => {
  const result = await attendanceService.reanalyze(req.params.id);
  ok(res, {
    attendance: toDto(result.row),
    ai: { status: result.status, message: result.message || null },
  });
});

module.exports = { checkIn, checkOut, today, list, manual, review, analyze };
