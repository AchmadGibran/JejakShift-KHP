const { calculatePayroll, lateFine } = require('../src/services/payrollEngine');
const { daysOfMonth } = require('../src/lib/time');

describe('lateFine — mode after_tolerance (default)', () => {
  test.each([
    [0, 0],
    [20, 0],
    [21, 5000],
    [30, 5000],
    [31, 10000],
    [40, 10000],
    [41, 15000],
    [60, 20000],
  ])('telat %i menit -> Rp%i', (m, fine) => expect(lateFine(m)).toBe(fine));
});

describe('lateFine — mode from_zero', () => {
  const rules = {
    late_calc_mode: 'from_zero',
    late_tolerance_min: 20,
    late_step_min: 10,
    late_step_fine: 5000,
  };
  test.each([
    [20, 0],
    [21, 15000],
    [30, 15000],
    [31, 20000],
    [60, 30000],
  ])('telat %i menit -> Rp%i', (m, fine) => expect(lateFine(m, rules)).toBe(fine));
});

describe('calculatePayroll', () => {
  const month = '2026-11';
  // 25 hari terjadwal (Senin–Sabtu), gaji harian Rp120.000 -> gaji bulan Rp3.000.000
  const scheduledDates = daysOfMonth(month)
    .filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() !== 0)
    .slice(0, 25);
  const base = { month, today: '2026-12-01', dailyWage: 120000, scheduledDates };
  const onTime = (dates, late = {}) =>
    dates.map((d) => ({ workDate: d, lateMinutes: late[d] || 0 }));

  test('jumlah hari terjadwal pada data uji = 25', () => expect(scheduledDates).toHaveLength(25));

  test('skenario emas: telat 25 + telat 45 + izin ditolak + kasbon 200rb -> potongan 365.000, bersih 2.635.000', () => {
    const [d1, d2, d3] = [scheduledDates[2], scheduledDates[9], scheduledDates[16]];
    const r = calculatePayroll({
      ...base,
      attendance: onTime(
        scheduledDates.filter((d) => d !== d3),
        { [d1]: 25, [d2]: 45 },
      ),
      requests: [{ type: 'izin', status: 'rejected', startDate: d3, endDate: d3 }],
      kasbon: [{ amount: 200000 }],
    });
    expect(r.totals).toMatchObject({
      lateFines: 20000,
      absenceDeductions: 120000,
      rejectedLeavePenalties: 25000,
      kasbon: 200000,
      totalDeductions: 365000,
    });
    expect(r.netSalary).toBe(2635000);
    expect(r.summary).toMatchObject({ late: 2, rejectedLeave: 1, present: 22, absent: 0 });
  });

  test('1 hari alpa tanpa pengajuan -> potongan 120.000', () => {
    const r = calculatePayroll({ ...base, attendance: onTime(scheduledDates.slice(1)) });
    expect(r.summary.absent).toBe(1);
    expect(r.totals.totalDeductions).toBe(120000);
    expect(r.netSalary).toBe(2880000);
  });

  test('sakit disetujui 2 hari -> potongan 0', () => {
    const [a, b] = scheduledDates;
    const r = calculatePayroll({
      ...base,
      attendance: onTime(scheduledDates.slice(2)),
      requests: [{ type: 'sakit', status: 'approved', startDate: a, endDate: b }],
    });
    expect(r.summary.sick).toBe(2);
    expect(r.totals.totalDeductions).toBe(0);
    expect(r.netSalary).toBe(3000000);
  });

  test('bulan tanpa data -> struktur kosong + pesan, bukan error', () => {
    const r = calculatePayroll({ month: '2026-01', today: '2026-12-01', dailyWage: 120000 });
    expect(r.hasData).toBe(false);
    expect(r.message).toBe('Belum ada data untuk bulan ini.');
    expect(r.netSalary).toBeNull();
  });

  test('batas: telat tepat 20 menit = tanpa denda (hadir)', () => {
    const r = calculatePayroll({
      ...base,
      attendance: onTime(scheduledDates, { [scheduledDates[0]]: 20 }),
    });
    expect(r.totals.lateFines).toBe(0);
    expect(r.summary.late).toBe(0);
  });

  test('potongan melebihi gaji -> bersih 0, shortfall & peringatan', () => {
    const r = calculatePayroll({
      ...base,
      attendance: onTime(scheduledDates),
      kasbon: [{ amount: 3500000 }],
    });
    expect(r.netSalary).toBe(0);
    expect(r.shortfall).toBe(500000);
    expect(r.warning).toMatch(/melebihi/i);
  });

  test('hari ini & masa depan tanpa presensi = belum berlangsung, bukan alpa', () => {
    const r = calculatePayroll({ ...base, today: scheduledDates[0], attendance: [] });
    expect(r.summary.absent).toBe(0);
    expect(r.summary.upcoming).toBe(25);
  });

  test('izin ditolak yang masih tahun depan tidak dipotong; pengajuan pending tidak dipotong', () => {
    const [a, b] = scheduledDates;
    const r = calculatePayroll({
      ...base,
      attendance: onTime(scheduledDates.slice(2)),
      requests: [
        { type: 'izin', status: 'pending', startDate: a, endDate: a },
        { type: 'sakit', status: 'pending', startDate: b, endDate: b },
      ],
    });
    expect(r.summary.pendingRequest).toBe(2);
    expect(r.totals.totalDeductions).toBe(0);
  });

  test('gaji bulan = gaji harian x hari terjadwal; semua angka bulat (Rp100.000/hari, 27 hari)', () => {
    const dates = daysOfMonth('2026-10').filter(
      (d) => new Date(`${d}T00:00:00Z`).getUTCDay() !== 0,
    );
    const r = calculatePayroll({
      month: '2026-10',
      today: '2026-12-01',
      dailyWage: 100000,
      scheduledDates: dates,
      attendance: dates.slice(1).map((d) => ({ workDate: d, lateMinutes: 0 })),
    });
    expect(dates).toHaveLength(27);
    expect(r.grossPay).toBe(2700000);
    expect(r.totals.absenceDeductions).toBe(100000);
    expect(r.netSalary).toBe(2600000);
    expect(Number.isInteger(r.netSalary) && Number.isInteger(r.totals.totalDeductions)).toBe(true);
  });

  test('mode alpa tetap (fixed) memakai nilai tetap', () => {
    const r = calculatePayroll(
      { ...base, attendance: onTime(scheduledDates.slice(1)) },
      { absence_deduction_mode: 'fixed', absence_fixed_amount: 50000 },
    );
    expect(r.totals.absenceDeductions).toBe(50000);
  });
});
