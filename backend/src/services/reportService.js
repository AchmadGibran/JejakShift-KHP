'use strict';

const { query } = require('../db/pool');
const time = require('../lib/time');
const payroll = require('./payrollService');

// Ekspor CSV untuk dasbor tim Data Science. Kolom dijaga stabil; lihat docs/kamus_data.md.

const ATTENDANCE_COLUMNS = [
  'id',
  'employee_id',
  'employee_name',
  'work_date',
  'shift',
  'check_in_at',
  'check_out_at',
  'late_minutes',
  'in_lat',
  'in_lng',
  'in_accuracy_m',
  'ai_status',
  'is_suspicious',
  'ai_score',
  'ai_reasons',
  'owner_review',
  'source',
];
const REQUEST_COLUMNS = [
  'id',
  'employee_id',
  'employee_name',
  'type',
  'start_date',
  'end_date',
  'amount',
  'status',
  'decided_at',
  'deduct_month',
  'created_at',
];
const PAYROLL_COLUMNS = [
  'employee_id',
  'employee_name',
  'month',
  'daily_wage',
  'scheduled_days',
  'gross_pay',
  'present',
  'late',
  'leave',
  'sick',
  'absent',
  'rejected_leave',
  'late_fines',
  'absence_deductions',
  'absence_penalties',
  'kasbon',
  'total_deductions',
  'net_salary',
];

async function attendance(month) {
  const { first, last } = time.monthRange(month);
  const { rows } = await query(
    `SELECT a.id, a.user_id AS employee_id, u.name AS employee_name, a.work_date, sh.name AS shift,
            a.check_in_at, a.check_out_at, a.late_minutes, a.in_lat, a.in_lng, a.in_accuracy_m,
            a.ai_status, a.is_suspicious, a.ai_score, a.ai_reasons, a.owner_review, a.source
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN shifts sh ON sh.id = a.shift_id
      WHERE a.work_date BETWEEN $1 AND $2
      ORDER BY a.work_date, u.name`,
    [first, last],
  );
  return { filename: `presensi_${month}.csv`, rows, columns: ATTENDANCE_COLUMNS };
}

async function requests(month) {
  const { first, last } = time.monthRange(month);
  const { rows } = await query(
    `SELECT r.id, r.user_id AS employee_id, u.name AS employee_name, r.type, r.start_date,
            r.end_date, r.amount, r.status, r.decided_at, r.deduct_month, r.created_at
       FROM requests r JOIN users u ON u.id = r.user_id
      WHERE (r.created_at AT TIME ZONE 'Asia/Makassar')::date BETWEEN $1 AND $2
      ORDER BY r.created_at`,
    [first, last],
  );
  return { filename: `pengajuan_${month}.csv`, rows, columns: REQUEST_COLUMNS };
}

async function payrollSummary(month) {
  const rows = (await payroll.getMonth(month)).map((p) => ({
    employee_id: p.employee.id,
    employee_name: p.employee.name,
    month,
    daily_wage: p.dailyWage,
    scheduled_days: p.summary.scheduledDays,
    gross_pay: p.grossPay,
    present: p.summary.present,
    late: p.summary.late,
    leave: p.summary.leave,
    sick: p.summary.sick,
    absent: p.summary.absent,
    rejected_leave: p.summary.rejectedLeave,
    late_fines: p.totals.lateFines,
    absence_deductions: p.totals.absenceDeductions,
    absence_penalties: p.totals.absencePenalties,
    kasbon: p.totals.kasbon,
    total_deductions: p.totals.totalDeductions,
    net_salary: p.netSalary,
  }));
  return { filename: `gaji_${month}.csv`, rows, columns: PAYROLL_COLUMNS };
}

module.exports = { attendance, requests, payroll: payrollSummary };
