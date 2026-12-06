// Memastikan DATA CONTOH seed menghasilkan angka skenario emas (Raka, bulan sebelumnya).
const { generateDataset } = require('../seed/data');
const { calculatePayroll } = require('../src/services/payrollEngine');

describe('seed deterministik', () => {
  const ds = generateDataset({ today: '2026-12-01' });
  const raka = ds.employees[0];
  const pay = (month) =>
    calculatePayroll({
      month,
      today: ds.today,
      dailyWage: raka.daily_wage,
      scheduledDates: ds.schedules.filter((s) => s.user_id === raka.id).map((s) => s.work_date),
      attendance: ds.attendance
        .filter((a) => a.user_id === raka.id)
        .map((a) => ({ workDate: a.work_date, lateMinutes: a.late_minutes })),
      requests: ds.requests
        .filter((r) => r.user_id === raka.id && r.type !== 'kasbon')
        .map((r) => ({
          type: r.type,
          status: r.status,
          startDate: r.start_date,
          endDate: r.end_date,
        })),
      kasbon: ds.requests
        .filter(
          (r) =>
            r.user_id === raka.id &&
            r.type === 'kasbon' &&
            r.status === 'approved' &&
            r.deduct_month === month,
        )
        .map((r) => ({ amount: r.amount })),
    });

  test('Raka bulan sebelumnya: potongan 365.000, gaji bersih 2.635.000', () => {
    const r = pay(ds.months.m1);
    expect(r.totals.totalDeductions).toBe(365000);
    expect(r.netSalary).toBe(2635000);
  });
  test('generator deterministik (dua kali jalan identik)', () =>
    expect(JSON.stringify(generateDataset({ today: '2026-12-01' }).attendance)).toBe(
      JSON.stringify(ds.attendance),
    ));
  test('ada presensi yang ditandai mencurigakan pada data contoh', () =>
    expect(ds.attendance.some((a) => a.is_suspicious)).toBe(true));
});
