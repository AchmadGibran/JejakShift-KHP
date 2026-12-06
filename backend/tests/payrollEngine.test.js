const { calculatePayroll, lateFine } = require('../src/services/payrollEngine');
const { daysOfMonth } = require('../src/lib/time');

describe('lateFine — ceil((telat − toleransi) ÷ kelipatan) × denda', () => {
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
      absencePenalties: 25000,
      kasbon: 200000,
      totalDeductions: 365000,
    });
    expect(r.netSalary).toBe(2635000);
    expect(r.summary).toMatchObject({ late: 2, rejectedLeave: 1, present: 22, absent: 0 });
  });

  test('1 hari alpa tanpa pengajuan -> potongan harian 120.000 + Rp25.000 = 145.000', () => {
    const r = calculatePayroll({ ...base, attendance: onTime(scheduledDates.slice(1)) });
    expect(r.summary.absent).toBe(1);
    expect(r.totals).toMatchObject({
      absenceDeductions: 120000,
      absencePenalties: 25000,
      totalDeductions: 145000,
    });
    expect(r.netSalary).toBe(2855000);
  });

  test('alpa diperlakukan sama dengan izin ditolak (potongan dan penalti identik)', () => {
    const [d] = scheduledDates;
    const rest = onTime(scheduledDates.slice(1));
    const alpa = calculatePayroll({ ...base, attendance: rest });
    const ditolak = calculatePayroll({
      ...base,
      attendance: rest,
      requests: [{ type: 'izin', status: 'rejected', startDate: d, endDate: d }],
    });
    expect(alpa.totals).toEqual(ditolak.totals);
    expect(alpa.netSalary).toBe(ditolak.netSalary);
    expect(alpa.days[0].status).toBe('alpa');
    expect(ditolak.days[0].status).toBe('izin_ditolak');
  });

  test('penalti alpa mengikuti nilai aturan yang diubah owner', () => {
    const r = calculatePayroll(
      { ...base, attendance: onTime(scheduledDates.slice(1)) },
      { rejected_leave_penalty: 40000 },
    );
    expect(r.totals.absencePenalties).toBe(40000);
  });

  test('sakit disetujui 2 hari -> dipotong 2 hari gaji, tanpa denda', () => {
    const [a, b] = scheduledDates;
    const r = calculatePayroll({
      ...base,
      attendance: onTime(scheduledDates.slice(2)),
      requests: [{ type: 'sakit', status: 'approved', startDate: a, endDate: b }],
    });
    expect(r.summary.sick).toBe(2);
    expect(r.totals).toMatchObject({
      absenceDeductions: 240000,
      absencePenalties: 0,
      totalDeductions: 240000,
    });
    expect(r.netSalary).toBe(2760000);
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
    expect(r.totals.totalDeductions).toBe(125000);
    expect(r.netSalary).toBe(2575000);
    expect(Number.isInteger(r.netSalary) && Number.isInteger(r.totals.totalDeductions)).toBe(true);
  });

  test('izin disetujui -> potong 1 hari gaji tanpa denda; izin ditolak -> potong + denda', () => {
    const [a, b] = scheduledDates;
    const rest = onTime(scheduledDates.slice(2));
    const ok = calculatePayroll({
      ...base,
      attendance: rest,
      requests: [
        { type: 'izin', status: 'approved', startDate: a, endDate: a },
        { type: 'izin', status: 'approved', startDate: b, endDate: b },
      ],
    });
    const no = calculatePayroll({
      ...base,
      attendance: rest,
      requests: [{ type: 'izin', status: 'rejected', startDate: a, endDate: b }],
    });
    expect(ok.totals).toMatchObject({ absenceDeductions: 240000, absencePenalties: 0 });
    expect(no.totals).toMatchObject({ absenceDeductions: 240000, absencePenalties: 50000 });
  });

  describe('telat 60 menit = alpa (sudah termasuk toleransi)', () => {
    const d = scheduledDates[0];
    const run = (m) =>
      calculatePayroll({ ...base, attendance: onTime(scheduledDates, { [d]: m }) });
    test('telat 59 menit -> terlambat, denda Rp20.000', () => {
      const r = run(59);
      expect(r.days[0].status).toBe('terlambat');
      expect(r.totals.lateFines).toBe(20000);
    });
    test('telat 60 menit -> alpa: potong 1 hari + denda alpa, tanpa denda telat', () => {
      const r = run(60);
      expect(r.days[0].status).toBe('alpa');
      expect(r.days[0].note).toMatch(/alpa/);
      expect(r.totals).toMatchObject({
        lateFines: 0,
        absenceDeductions: 120000,
        absencePenalties: 25000,
      });
      expect(r.summary).toMatchObject({ absent: 1, late: 0, present: 24 });
    });
  });

  test('presensi ditandai tidak valid oleh owner -> diperlakukan alpa', () => {
    const att = onTime(scheduledDates);
    att[3] = { ...att[3], invalid: true };
    const r = calculatePayroll({ ...base, attendance: att });
    expect(r.days[3].status).toBe('alpa');
    expect(r.totals).toMatchObject({ absenceDeductions: 120000, absencePenalties: 25000 });
  });

  test('gaji sementara = hari hadir/terlambat x gaji harian - denda - kasbon', () => {
    const today = scheduledDates[9]; // 9 hari sudah lewat, sisanya belum berlangsung
    const att = onTime(scheduledDates.slice(0, 9), { [scheduledDates[1]]: 25 });
    const r = calculatePayroll({
      ...base,
      today,
      attendance: att,
      kasbon: [{ amount: 100000, reason: 'Biaya berobat anak', date: '2026-11-05' }],
    });
    expect(r.earnedDays).toBe(9);
    expect(r.earnedPay).toBe(1080000);
    expect(r.accruedNet).toBe(1080000 - 5000 - 100000);
    expect(r.kasbonItems).toEqual([
      { amount: 100000, reason: 'Biaya berobat anak', date: '2026-11-05' },
    ]);
  });

  test('gaji sementara tidak pernah negatif', () => {
    const r = calculatePayroll({
      ...base,
      today: scheduledDates[1],
      attendance: onTime([scheduledDates[0]]),
      kasbon: [{ amount: 500000 }],
    });
    expect(r.accruedNet).toBe(0);
  });

  describe('penetapan status oleh owner (overrides)', () => {
    const [d0, d1] = scheduledDates;
    const rest = onTime(scheduledDates.slice(2));
    test('override alpa mengalahkan presensi: potongan harian + Rp25.000', () => {
      const r = calculatePayroll({
        ...base,
        attendance: [...onTime([d0, d1]), ...rest],
        overrides: [{ date: d0, status: 'alpa' }],
      });
      expect(r.days[0].status).toBe('alpa');
      expect(r.days[0].manual).toBe(true);
      expect(r.totals).toMatchObject({
        absenceDeductions: 120000,
        absencePenalties: 25000,
        totalDeductions: 145000,
      });
    });
    test('override izin/sakit dipotong 1 hari gaji tanpa denda', () => {
      const r = calculatePayroll({
        ...base,
        attendance: rest,
        overrides: [
          { date: d0, status: 'izin' },
          { date: d1, status: 'sakit' },
        ],
      });
      expect(r.summary).toMatchObject({ leave: 1, sick: 1, absent: 0 });
      expect(r.totals).toMatchObject({
        absenceDeductions: 240000,
        absencePenalties: 0,
        totalDeductions: 240000,
      });
    });
    test('override mengalahkan izin ditolak', () => {
      const r = calculatePayroll({
        ...base,
        attendance: rest,
        overrides: [
          { date: d0, status: 'izin' },
          { date: d1, status: 'izin' },
        ],
        requests: [{ type: 'izin', status: 'rejected', startDate: d0, endDate: d1 }],
      });
      expect(r.totals).toMatchObject({ absencePenalties: 0, totalDeductions: 240000 }); // denda alpa tidak berlaku
    });
  });
});

describe('peringatan batas pemotongan 50% (PP 36/2021 Pasal 65)', () => {
  const month = '2026-11';
  const dates = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
  const present = dates.map((d) => ({ workDate: d, lateMinutes: 0 }));
  test('kasbon 50% upah atau kurang: tanpa peringatan', () => {
    const r = calculatePayroll({
      month,
      today: '2026-12-01',
      dailyWage: 100000,
      scheduledDates: dates,
      attendance: present,
      kasbon: [{ amount: 200000 }],
    });
    expect(r.overLegalCap).toBe(false);
  });
  test('kasbon lebih dari 50% upah: diberi peringatan, angka tidak diubah', () => {
    const r = calculatePayroll({
      month,
      today: '2026-12-01',
      dailyWage: 100000,
      scheduledDates: dates,
      attendance: present,
      kasbon: [{ amount: 250000 }],
    });
    expect(r.overLegalCap).toBe(true);
    expect(r.legalCapNote).toMatch(/50%/);
    expect(r.netSalary).toBe(150000);
  });
});
