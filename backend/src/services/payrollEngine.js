'use strict';

/**
 * Mesin potongan gaji. Fungsi murni: tanpa akses DB maupun jam sistem.
 * Aturan bisnis (docs/ATURAN.md):
 * - Telat <= toleransi: 0. Telat > toleransi: ceil((telat - toleransi) / kelipatan) x denda.
 * - Telat >= `late_absent_min` (termasuk toleransi) = ALPA. Presensi masuk ditutup tepat di batas ini,
 *   jadi kasus ini hanya muncul dari data lama atau koreksi owner.
 * - Alpa = potong 1 hari gaji + `rejected_leave_penalty`. Izin ditolak, presensi ditandai tidak valid = alpa.
 * - Izin/sakit DISETUJUI = potong 1 hari gaji, tanpa denda (tidak masuk = tidak digaji).
 * Gaji bulan = gaji harian x jumlah hari terjadwal, sehingga seluruh angka bilangan bulat.
 * `earnedPay`/`accruedNet` = gaji sementara yang sudah menjadi hak (hanya hari hadir/terlambat sejauh ini).
 */
const DEFAULTS = require('../lib/defaultRules');
const { formatDuration } = require('../lib/time');

const covers = (request, date) => request.startDate <= date && date <= request.endDate;

/** Denda keterlambatan untuk `lateMinutes` (bilangan bulat, dibulatkan ke bawah dari detik). */
function lateFine(lateMinutes, rules = DEFAULTS) {
  if (lateMinutes <= rules.late_tolerance_min) return 0;
  return (
    Math.ceil((lateMinutes - rules.late_tolerance_min) / rules.late_step_min) * rules.late_step_fine
  );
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
      absencePenalties: 0,
      kasbon: 0,
      totalDeductions: 0,
    },
    netSalary: null,
    earnedDays: 0,
    earnedPay: 0,
    accruedNet: null,
    kasbonItems: [],
    shortfall: 0,
    warning: null,
    overLegalCap: false,
    legalCapNote: null,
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
 * @param {{date: string, status: 'izin'|'sakit'|'alpa'}[]} [input.overrides] status yang ditetapkan owner (mengalahkan presensi/pengajuan)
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
  const overrides = new Map((input.overrides || []).map((o) => [o.date, o.status])); // penetapan owner: izin|sakit|alpa
  const kasbonTotal = (input.kasbon || []).reduce((sum, k) => sum + k.amount, 0);

  if (!scheduled.length && !attendance.size && !kasbonTotal) return emptyResult(month, dailyWage);

  const absenceRate = dailyWage;
  const kasbonItems = (input.kasbon || []).map((k) => ({
    amount: k.amount,
    reason: k.reason || '',
    date: k.date || null,
  }));
  const summary = { ...emptyResult(month, dailyWage).summary, scheduledDays: scheduled.length };
  const totals = { lateFines: 0, absenceDeductions: 0, absencePenalties: 0, kasbon: kasbonTotal };

  const days = scheduled.map((date) => {
    const day = { date, status: '', lateMinutes: 0, fine: 0, deduction: 0, penalty: 0 };
    const present = attendance.get(date);
    const forced = overrides.get(date);

    if (forced) {
      day.status = forced;
      day.manual = true;
      if (forced === 'alpa') {
        summary.absent += 1;
        day.deduction = absenceRate;
        day.penalty = rules.rejected_leave_penalty;
        totals.absenceDeductions += absenceRate;
        totals.absencePenalties += day.penalty;
      } else {
        summary[forced === 'sakit' ? 'sick' : 'leave'] += 1;
        day.deduction = absenceRate; // izin/sakit: tidak masuk = tidak digaji, tanpa denda
        totals.absenceDeductions += absenceRate;
      }
      return day;
    }

    if (present) {
      day.lateMinutes = present.lateMinutes;
      const markAbsent = (note) => {
        day.status = 'alpa';
        day.note = note;
        summary.absent += 1;
        day.deduction = absenceRate;
        day.penalty = rules.rejected_leave_penalty;
        totals.absenceDeductions += absenceRate;
        totals.absencePenalties += day.penalty;
      };
      if (present.invalid) markAbsent('Presensi ditandai tidak valid oleh owner');
      else if (present.lateMinutes >= rules.late_absent_min)
        markAbsent(
          `Masuk ${formatDuration(present.lateMinutes)} setelah shift dimulai (batas ${formatDuration(rules.late_absent_min)}), dihitung alpa`,
        );
      else if (present.lateMinutes > rules.late_tolerance_min) {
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
      day.deduction = absenceRate; // disetujui tetap dipotong 1 hari gaji, tanpa denda
      totals.absenceDeductions += absenceRate;
    } else if (byStatus('rejected') && date < today) {
      day.status = 'izin_ditolak';
      summary.rejectedLeave += 1;
      day.deduction = absenceRate;
      day.penalty = rules.rejected_leave_penalty;
      totals.absenceDeductions += absenceRate;
      totals.absencePenalties += day.penalty;
    } else if (byStatus('pending')) {
      day.status = 'menunggu_keputusan';
      summary.pendingRequest += 1;
    } else if (date < today) {
      day.status = 'alpa';
      summary.absent += 1;
      day.deduction = absenceRate;
      day.penalty = rules.rejected_leave_penalty; // alpa diperlakukan sama dengan izin ditolak
      totals.absenceDeductions += absenceRate;
      totals.absencePenalties += day.penalty;
    } else {
      day.status = 'belum_berlangsung';
      summary.upcoming += 1;
    }
    return day;
  });

  const grossPay = dailyWage * scheduled.length;
  const totalDeductions =
    totals.lateFines + totals.absenceDeductions + totals.absencePenalties + totals.kasbon;
  const exceeds = totalDeductions > grossPay;
  const earnedDays = summary.present + summary.late;
  const earnedPay = dailyWage * earnedDays;
  const accrued = earnedPay - totals.lateFines - totals.absencePenalties - totals.kasbon;

  // PP 36/2021 Pasal 65: pemotongan upah (denda + uang muka/kasbon) paling banyak 50% dari upah yang dibayarkan.
  // Potongan hari tidak masuk bukan pemotongan (upahnya memang tidak timbul), jadi tidak ikut dihitung.
  // Hanya PERINGATAN untuk owner; angka gaji tidak diubah otomatis.
  const wageDue = grossPay - totals.absenceDeductions;
  const wageCuts = totals.lateFines + totals.absencePenalties + totals.kasbon;
  const overLegalCap = wageDue > 0 && wageCuts > wageDue / 2;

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
    earnedDays,
    earnedPay,
    accruedNet: Math.max(0, accrued),
    kasbonItems,
    shortfall: exceeds ? totalDeductions - grossPay : 0,
    warning: exceeds ? 'Potongan melebihi gaji.' : null,
    overLegalCap,
    legalCapNote: overLegalCap
      ? 'Denda + kasbon melebihi 50% upah bulan ini (batas pemotongan upah PP 36/2021 Pasal 65). Pertimbangkan memotong sisanya bulan berikutnya.'
      : null,
  };
}

module.exports = { calculatePayroll, lateFine };
