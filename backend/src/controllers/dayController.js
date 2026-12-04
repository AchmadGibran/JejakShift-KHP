'use strict';

const { query } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const errors = require('../lib/errors');
const time = require('../lib/time');
const payroll = require('../services/payrollService');
const dayService = require('../services/dayService');

/** Rincian satu bulan untuk satu karyawan: jadwal, presensi, penetapan owner, dan hitungan gaji harian. */
const monthDetail = handler(async (req, res) => {
  const month = req.query.month || time.witaMonth();
  const id = req.params.id;
  const { rows: [emp] } = await query("SELECT id, name, username, daily_wage, is_active FROM users WHERE id=$1 AND role='employee'", [id]);
  if (!emp) throw errors.notFound('Karyawan tidak ditemukan.');
  const { first, last } = time.monthRange(month);
  const [row] = await payroll.getMonth(month, id);
  const [att, sch, ovr] = await Promise.all([
    query(`SELECT id, work_date, check_in_at, check_out_at, late_minutes, source, is_suspicious, owner_review, review_note
             FROM attendance WHERE user_id=$1 AND work_date BETWEEN $2 AND $3`, [id, first, last]),
    query(`SELECT s.work_date, s.shift_id, sh.name, sh.start_time, sh.end_time
             FROM schedules s JOIN shifts sh ON sh.id=s.shift_id WHERE s.user_id=$1 AND s.work_date BETWEEN $2 AND $3`, [id, first, last]),
    query('SELECT work_date, status, note FROM day_overrides WHERE user_id=$1 AND work_date BETWEEN $2 AND $3', [id, first, last]),
  ]);
  ok(res, {
    employee: { id: emp.id, name: emp.name, username: emp.username, dailyWage: emp.daily_wage, isActive: emp.is_active },
    month,
    today: time.witaDate(),
    locked: await payroll.isMonthLocked(month),
    payroll: row,
    schedule: sch.rows.map((r) => ({ date: r.work_date, shiftId: r.shift_id, shiftName: r.name, startTime: String(r.start_time).slice(0, 5), endTime: String(r.end_time).slice(0, 5) })),
    attendance: att.rows.map((r) => ({
      id: r.id, date: r.work_date, checkInAt: r.check_in_at, checkOutAt: r.check_out_at, lateMinutes: r.late_minutes,
      source: r.source, isSuspicious: r.is_suspicious, ownerReview: r.owner_review, reviewNote: r.review_note,
    })),
    overrides: ovr.rows.map((r) => ({ date: r.work_date, status: r.status, note: r.note })),
  });
});

const setDay = handler(async (req, res) => {
  ok(res, await dayService.setDay(req.user, req.params.id, req.params.date, req.body));
});

module.exports = { monthDetail, setDay };
