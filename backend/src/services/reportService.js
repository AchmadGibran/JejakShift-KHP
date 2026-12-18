'use strict';

const { query } = require('../db/pool');
const time = require('../lib/time');
const payroll = require('./payrollService');
const shifts = require('./shiftService');
const { getRules } = require('./rulesService');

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

/**
 * Paket data untuk dasbor Streamlit tim DS. Status harian dan angka rupiah DIHITUNG di sini oleh mesin gaji
 * yang sama dengan menu Gaji (termasuk koreksi owner, tinjauan presensi, dan bulan yang sudah dikunci),
 * sehingga dasbor tidak perlu menghitung ulang aturan bisnis dan angkanya tidak bisa berselisih.
 * Tidak memuat koordinat GPS, nomor telepon, maupun username (data minimum yang dibutuhkan dasbor).
 */
async function dashboard(months = 4) {
  const today = time.witaDate();
  const thisMonth = time.witaMonth();
  const monthList = Array.from({ length: months }, (_, i) =>
    time.addMonths(thisMonth, i - months + 1),
  );
  const from = time.monthRange(monthList[0]).first;
  const to = time.monthRange(thisMonth).last;

  const [rules, shiftList, employees, scheduleRows, attendanceRows, payrollRows] =
    await Promise.all([
      getRules(),
      shifts.list(),
      query(
        "SELECT id, name, daily_wage, is_active FROM users WHERE role = 'employee' ORDER BY is_active DESC, name",
      ),
      query(
        `SELECT s.user_id, s.work_date, sh.name AS shift_name
         FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
        WHERE s.work_date BETWEEN $1 AND $2`,
        [from, to],
      ),
      query(
        `SELECT user_id, work_date, check_in_at, check_out_at, is_suspicious, ai_reasons, owner_review
         FROM attendance WHERE work_date BETWEEN $1 AND $2`,
        [from, to],
      ),
      Promise.all(monthList.map((month) => payroll.getMonth(month))),
    ]);

  const key = (userId, date) => `${userId}|${date}`;
  const shiftOf = new Map(
    scheduleRows.rows.map((r) => [key(r.user_id, r.work_date), r.shift_name]),
  );
  const attendanceOf = new Map(attendanceRows.rows.map((r) => [key(r.user_id, r.work_date), r]));
  const nameOf = new Map(employees.rows.map((e) => [e.id, e.name]));

  const days = [];
  const payrolls = [];
  payrollRows.forEach((rows, index) => {
    const month = monthList[index];
    for (const row of rows) {
      if (!row.hasData) continue;
      const userId = row.employee.id;
      payrolls.push({
        userId,
        month,
        dailyWage: row.dailyWage,
        scheduledDays: row.summary.scheduledDays,
        present: row.summary.present,
        late: row.summary.late,
        leave: row.summary.leave,
        sick: row.summary.sick,
        absent: row.summary.absent,
        rejectedLeave: row.summary.rejectedLeave,
        pendingRequest: row.summary.pendingRequest,
        upcoming: row.summary.upcoming,
        grossPay: row.grossPay,
        lateFines: row.totals.lateFines,
        absenceDeductions: row.totals.absenceDeductions,
        absencePenalties: row.totals.absencePenalties,
        kasbon: row.totals.kasbon,
        totalDeductions: row.totals.totalDeductions,
        earnedPay: row.earnedPay,
        accruedNet: row.accruedNet,
        netSalary: row.netSalary,
        finalized: Boolean(row.finalized),
      });
      for (const day of row.days) {
        // Hari yang belum terjadi (termasuk yang sudah punya pengajuan menunggu) bukan bahan analisis.
        if (day.status === 'belum_berlangsung' || day.date > today) continue;
        const att = attendanceOf.get(key(userId, day.date));
        days.push({
          userId,
          date: day.date,
          month,
          shift: shiftOf.get(key(userId, day.date)) || null,
          status: day.status,
          lateMinutes: day.lateMinutes,
          fine: day.fine,
          deduction: day.deduction,
          penalty: day.penalty,
          manual: Boolean(day.manual),
          checkInAt: att?.check_in_at ?? null,
          checkOutAt: att?.check_out_at ?? null,
          isSuspicious: Boolean(att?.is_suspicious),
          aiReasons: att?.ai_reasons ?? [],
          ownerReview: att?.owner_review ?? null,
        });
      }
    }
  });

  return {
    generatedAt: new Date().toISOString(),
    today,
    months: monthList,
    rules,
    shifts: shiftList,
    employees: employees.rows.map((e) => ({
      id: e.id,
      name: nameOf.get(e.id),
      dailyWage: e.daily_wage,
      isActive: e.is_active,
    })),
    days,
    payroll: payrolls,
  };
}

module.exports = { attendance, requests, payroll: payrollSummary, dashboard };
