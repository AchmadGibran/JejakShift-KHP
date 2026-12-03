'use strict';

/**
 * Mesin potongan gaji. Fungsi murni: tanpa akses DB maupun jam sistem.
 * Aturan bisnis: docs/ASUMSI.md. Gaji bulan = gaji harian x jumlah hari terjadwal pada bulan itu,
 * sehingga seluruh angka berupa bilangan bulat (tanpa pecahan).
 */
const DEFAULTS = require('../lib/defaultRules');

const covers = (request, date) => request.startDate <= date && date <= request.endDate;

/** Denda keterlambatan untuk `lateMinutes` (bilangan bulat, dibulatkan ke bawah dari detik). */
function lateFine(lateMinutes, rules = DEFAULTS) {
  if (lateMinutes <= rules.late_tolerance_min) return 0;
  const base =
    rules.late_calc_mode === 'from_zero' ? lateMinutes : lateMinutes - rules.late_tolerance_min;
  return Math.ceil(base / rules.late_step_min) * rules.late_step_fine;
}

function emptyResult(month, dailyWage) {
  return {
    month,
    hasData: false,
    message: 'Belum ada data untuk bulan ini.',
    dailyWage,
    grossPay: 0,
    days: [],
    summary: {
      scheduledDays: 0,
      present: 0,
      late: 0,
      leave: 0,
      sick: 0,
      absent: 0,
      rejectedLeave: 0,
      pendingRequest: 0,
      upcoming: 0,
    },
    totals: {
      lateFines: 0,
      absenceDeductions: 0,
      rejectedLeavePenalties: 0,
      kasbon: 0,
      totalDeductions: 0,
    },
    netSalary: null,
    shortfall: 0,
    warning: null,
  };
}

/**
 * @param {object} input
 * @param {string} input.month YYYY-MM
 * @param {string} input.today YYYY-MM-DD (WITA)
 * @param {number} input.dailyWage gaji per hari kerja (Rp, bilangan bulat)
 * @param {string[]} input.scheduledDates tanggal terjadwal pada bulan itu
 * @param {{workDate: string, lateMinutes: number}[]} input.attendance
 * @param {{type: 'izin'|'sakit', status: string, startDate: string, endDate: string}[]} input.requests
 * @param {{amount: number}[]} input.kasbon kasbon disetujui yang dipotong pada bulan ini
 * @param {object} [rulesInput] aturan (nilai bawaan: lib/defaultRules)
 */
function calculatePayroll(input, rulesInput = DEFAULTS) {
  const rules = { ...DEFAULTS, ...rulesInput };
  const { month, today, dailyWage } = input;
  const scheduled = [...new Set(input.scheduledDates || [])]
    .filter((date) => date.startsWith(month))
    .sort();
  const attendance = new Map((input.attendance || []).map((a) => [a.workDate, a]));
  const leaves = input.requests || [];
  const kasbonTotal = (input.kasbon || []).reduce((sum, k) => sum + k.amount, 0);

  if (!scheduled.length && !attendance.size && !kasbonTotal) return emptyResult(month, dailyWage);

  const absenceRate =
    rules.absence_deduction_mode === 'fixed' ? rules.absence_fixed_amount : dailyWage;
  const summary = { ...emptyResult(month, dailyWage).summary, scheduledDays: scheduled.length };
  const totals = {
    lateFines: 0,
    absenceDeductions: 0,
    rejectedLeavePenalties: 0,
    kasbon: kasbonTotal,
  };

  const days = scheduled.map((date) => {
    const day = { date, status: '', lateMinutes: 0, fine: 0, deduction: 0, penalty: 0 };
    const present = attendance.get(date);

    if (present) {
      day.lateMinutes = present.lateMinutes;
      if (present.lateMinutes > rules.late_tolerance_min) {
        day.status = 'terlambat';
        summary.late += 1;
        day.fine = lateFine(present.lateMinutes, rules);
        totals.lateFines += day.fine;
      } else {
        day.status = 'hadir';
        summary.present += 1;
      }
      return day;
    }

    const covering = leaves.filter((request) => covers(request, date));
    const byStatus = (status) => covering.find((request) => request.status === status);
    const approved = byStatus('approved');

    if (approved) {
      const isSick = approved.type === 'sakit';
      day.status = isSick ? 'sakit' : 'izin';
      summary[isSick ? 'sick' : 'leave'] += 1;
      if (isSick ? rules.approved_sick_deduct : rules.approved_leave_deduct) {
        day.deduction = absenceRate;
        totals.absenceDeductions += absenceRate;
      }
    } else if (byStatus('rejected') && date < today) {
      day.status = 'izin_ditolak';
      summary.rejectedLeave += 1;
      day.deduction = absenceRate;
      day.penalty = rules.rejected_leave_penalty;
      totals.absenceDeductions += absenceRate;
      totals.rejectedLeavePenalties += day.penalty;
    } else if (byStatus('pending')) {
      day.status = 'menunggu_keputusan';
      summary.pendingRequest += 1;
    } else if (date < today) {
      day.status = 'alpa';
      summary.absent += 1;
      day.deduction = absenceRate;
      totals.absenceDeductions += absenceRate;
    } else {
      day.status = 'belum_berlangsung';
      summary.upcoming += 1;
    }
    return day;
  });

  const grossPay = dailyWage * scheduled.length;
  const totalDeductions =
    totals.lateFines + totals.absenceDeductions + totals.rejectedLeavePenalties + totals.kasbon;
  const exceeds = totalDeductions > grossPay;

  return {
    month,
    hasData: true,
    message: null,
    dailyWage,
    grossPay,
    days,
    summary,
    totals: { ...totals, totalDeductions },
    netSalary: exceeds ? 0 : grossPay - totalDeductions,
    shortfall: exceeds ? totalDeductions - grossPay : 0,
    warning: exceeds ? 'Potongan melebihi gaji.' : null,
  };
}

module.exports = { calculatePayroll, lateFine };
