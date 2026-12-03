// Ekspor DATA CONTOH ke docs/data_contoh/*.csv untuk tim Data Science (tanpa DB).
const fs = require('fs');
const path = require('path');
const { toCsv } = require('../src/lib/csv');
const { generateDataset } = require('./data');
const { calculatePayroll } = require('../src/services/payrollEngine');
const { witaDate } = require('../src/lib/time');

const today = process.env.SEED_TODAY || witaDate();
const ds = generateDataset({ today });
const out = path.join(__dirname, '..', '..', 'docs', 'data_contoh');
fs.mkdirSync(out, { recursive: true });
const L = 'DATA CONTOH';
const name = Object.fromEntries(ds.employees.map((e) => [e.id, e.name]));
const shiftName = Object.fromEntries(ds.shifts.map((s) => [s.id, s.name]));
const write = (file, rows, cols) =>
  fs.writeFileSync(
    path.join(out, file),
    toCsv(
      rows.map((r) => ({ ...r, data_label: L })),
      [...cols, 'data_label'],
    ),
  );

write('karyawan.csv', ds.employees, ['id', 'username', 'name', 'daily_wage', 'is_active']);
write('shift.csv', ds.shifts, ['id', 'name', 'start_time', 'end_time', 'crosses_midnight']);
write(
  'jadwal.csv',
  ds.schedules.map((s) => ({ ...s, employee_name: name[s.user_id], shift: shiftName[s.shift_id] })),
  ['id', 'user_id', 'employee_name', 'work_date', 'shift'],
);
write(
  'presensi.csv',
  ds.attendance.map((a) => ({
    ...a,
    employee_name: name[a.user_id],
    shift: shiftName[a.shift_id],
  })),
  [
    'id',
    'user_id',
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
  ],
);
write(
  'pengajuan.csv',
  ds.requests.map((r) => ({ ...r, employee_name: name[r.user_id] })),
  [
    'id',
    'user_id',
    'employee_name',
    'type',
    'start_date',
    'end_date',
    'amount',
    'status',
    'decided_at',
    'deduct_month',
    'created_at',
  ],
);

const payroll = [];
for (const month of [ds.months.m2, ds.months.m1, ds.months.m0]) {
  for (const e of ds.employees) {
    const p = calculatePayroll({
      month,
      today,
      dailyWage: e.daily_wage,
      scheduledDates: ds.schedules.filter((s) => s.user_id === e.id).map((s) => s.work_date),
      attendance: ds.attendance
        .filter((a) => a.user_id === e.id)
        .map((a) => ({ workDate: a.work_date, lateMinutes: a.late_minutes })),
      requests: ds.requests
        .filter((r) => r.user_id === e.id && r.type !== 'kasbon' && r.status !== 'cancelled')
        .map((r) => ({
          type: r.type,
          status: r.status,
          startDate: r.start_date,
          endDate: r.end_date,
        })),
      kasbon: ds.requests
        .filter(
          (r) =>
            r.user_id === e.id &&
            r.type === 'kasbon' &&
            r.status === 'approved' &&
            r.deduct_month === month,
        )
        .map((r) => ({ amount: r.amount })),
    });
    if (!p.hasData) continue;
    payroll.push({
      employee_id: e.id,
      employee_name: e.name,
      month,
      daily_wage: p.dailyWage,
      gross_pay: p.grossPay,
      scheduled_days: p.summary.scheduledDays,
      present: p.summary.present,
      late: p.summary.late,
      leave: p.summary.leave,
      sick: p.summary.sick,
      absent: p.summary.absent,
      rejected_leave: p.summary.rejectedLeave,
      late_fines: p.totals.lateFines,
      absence_deductions: p.totals.absenceDeductions,
      rejected_penalties: p.totals.rejectedLeavePenalties,
      kasbon: p.totals.kasbon,
      total_deductions: p.totals.totalDeductions,
      net_salary: p.netSalary,
    });
  }
}
write('gaji_bulanan.csv', payroll, [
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
  'rejected_penalties',
  'kasbon',
  'total_deductions',
  'net_salary',
]);
console.log(`[export] CSV DATA CONTOH (acuan tanggal ${today}) ditulis ke ${out}`);
