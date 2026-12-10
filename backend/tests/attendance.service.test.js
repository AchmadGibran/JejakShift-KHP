// Tes layanan presensi dengan DB TIRUAN (tests/helpers/fakeDb.js) — bukan PostgreSQL asli.
jest.mock('../src/db/pool', () => require('./helpers/fakeDb'));
const fake = require('./helpers/fakeDb');
const svc = require('../src/services/attendanceService');
const T = require('../src/lib/time');

const w = (d, h, m = 0, s = 0) => T.witaToUtc(d, h * 60 + m + s / 60);
const pagi = {
  id: 's1',
  name: 'Pagi',
  start_time: '08:00:00',
  end_time: '16:00:00',
  crosses_midnight: false,
};
const malam = {
  id: 's3',
  name: 'Malam',
  start_time: '16:00:00',
  end_time: '24:00:00',
  crosses_midnight: false,
};
const U = { id: 'u1', role: 'employee' };
const owner = { id: 'o1', role: 'owner' };
const setup = (...s) => {
  fake.reset();
  fake.db.users.u1 = { id: 'u1', role: 'employee', name: 'Raka', is_active: true };
  s.forEach(([d, sh]) => fake.db.schedules.push({ user_id: 'u1', work_date: d, shift: sh }));
};
const fail = (p) =>
  p.then(
    () => null,
    (e) => e,
  );

const LOC = { lat: 0.1337, lng: 117.4753, accuracy: 10 };

describe('check-in / check-out', () => {
  test('tanpa lokasi -> LOCATION_REQUIRED', async () => {
    setup(['2026-12-02', pagi]);
    expect((await fail(svc.checkIn(U, {}, '', w('2026-12-02', 8)))).code).toBe('LOCATION_REQUIRED');
  });
  test('tanpa jadwal -> NO_SCHEDULE', async () => {
    setup();
    expect((await fail(svc.checkIn(U, LOC, '', w('2026-12-02', 8)))).code).toBe('NO_SCHEDULE');
  });
  test('61 menit sebelum shift -> OUTSIDE_CHECKIN_WINDOW', async () => {
    setup(['2026-12-02', pagi]);
    expect((await fail(svc.checkIn(U, LOC, '', w('2026-12-02', 6, 59)))).code).toBe(
      'OUTSIDE_CHECKIN_WINDOW',
    );
  });
  test('masuk 08:25:30 -> telat 25 menit, AI stub ok; ganda ditolak', async () => {
    setup(['2026-12-02', pagi]);
    const r = await svc.checkIn(
      U,
      { lat: 0.1337, lng: 117.4753, accuracy: 12 },
      '',
      w('2026-12-02', 8, 25, 30),
    );
    expect(r.lateMinutes).toBe(25);
    expect(r.ai.status).toBe('ok');
    expect((await fail(svc.checkIn(U, LOC, '', w('2026-12-02', 8, 30)))).code).toBe(
      'ALREADY_CHECKED_IN',
    );
  });
  test('keluar sebelum masuk -> NOT_CHECKED_IN; keluar ganda -> ALREADY_CHECKED_IN', async () => {
    setup(['2026-12-02', pagi]);
    expect((await fail(svc.checkOut(U, LOC, w('2026-12-02', 9)))).code).toBe('NOT_CHECKED_IN');
    await svc.checkIn(U, LOC, '', w('2026-12-02', 8));
    await svc.checkOut(U, LOC, w('2026-12-02', 16, 5));
    expect((await fail(svc.checkOut(U, LOC, w('2026-12-02', 16, 6)))).code).toBe(
      'ALREADY_CHECKED_OUT',
    );
  });
  test('today(): tombol masuk -> keluar sesuai status', async () => {
    setup(['2026-12-02', pagi]);
    let t = await svc.today('u1', w('2026-12-02', 7, 30));
    expect(t.canCheckIn).toBe(true);
    expect(t.canCheckOut).toBe(false);
    await svc.checkIn(U, LOC, '', w('2026-12-02', 8, 1));
    t = await svc.today('u1', w('2026-12-02', 9));
    expect(t.canCheckIn).toBe(false);
    expect(t.canCheckOut).toBe(true);
  });
});

describe('shift malam melewati tengah malam (perbaikan bug tombol keluar)', () => {
  test('pukul 00:10 hari berikutnya: tombol keluar tetap tersedia & shift tampil', async () => {
    setup(['2026-12-03', malam]);
    await svc.checkIn(U, LOC, '', w('2026-12-03', 15, 50));
    const t = await svc.today('u1', w('2026-12-04', 0, 10));
    expect(t.canCheckOut).toBe(true);
    expect(t.shift.name).toBe('Malam');
    expect(t.canCheckIn).toBe(false);
    const out = await svc.checkOut(U, LOC, w('2026-12-04', 0, 10));
    expect(out.workDate).toBe('2026-12-03');
  });
  test('setelah keluar, pukul 00:30 tidak ada tombol aktif', async () => {
    setup(['2026-12-03', malam]);
    await svc.checkIn(U, LOC, '', w('2026-12-03', 16, 0));
    await svc.checkOut(U, LOC, w('2026-12-04', 0, 5));
    const t = await svc.today('u1', w('2026-12-04', 0, 30));
    expect(t.canCheckOut).toBe(false);
    expect(t.canCheckIn).toBe(false);
  });
});

describe('batas presensi keluar & info jendela', () => {
  test('lupa keluar: lewat 4 jam setelah shift selesai -> CHECKOUT_CLOSED, tombol hilang', async () => {
    setup(['2026-12-02', pagi]);
    await svc.checkIn(U, LOC, '', w('2026-12-02', 8));
    expect((await svc.today('u1', w('2026-12-02', 19, 59))).canCheckOut).toBe(true);
    const late = w('2026-12-02', 20, 1);
    expect((await svc.today('u1', late)).canCheckOut).toBe(false);
    expect((await fail(svc.checkOut(U, LOC, late))).code).toBe('CHECKOUT_CLOSED');
  });
  test('alasan tombol mati: belum dibuka vs shift sudah selesai', async () => {
    setup(['2026-12-02', pagi]);
    const early = await svc.today('u1', w('2026-12-02', 6, 0));
    expect(early.reason).toBe('NOT_OPEN_YET');
    expect(early.window.opensAt).toBe(w('2026-12-02', 7).toISOString());
    expect((await svc.today('u1', w('2026-12-02', 16, 30))).reason).toBe('SHIFT_ENDED');
  });
  test('shift 23:00–07:00 tanpa centang: pukul 23:04 bisa masuk', async () => {
    setup([
      '2026-12-06',
      { id: 's9', name: 'Tes', start_time: '23:00', end_time: '07:00', crosses_midnight: false },
    ]);
    const t = await svc.today('u1', w('2026-12-06', 23, 4));
    expect(t.canCheckIn).toBe(true);
  });
});

describe('presensi masuk ditutup di batas alpa (telat 60 menit)', () => {
  test('08:59 masih bisa masuk (telat 59 menit, bukan alpa)', async () => {
    setup(['2026-12-02', pagi]);
    const r = await svc.checkIn(U, LOC, '', w('2026-12-02', 8, 59, 30));
    expect(r.lateMinutes).toBe(59);
  });
  test('09:00 ditolak CHECKIN_CLOSED dengan jam tutup yang jelas', async () => {
    setup(['2026-12-02', pagi]);
    const e = await fail(svc.checkIn(U, LOC, '', w('2026-12-02', 9, 0)));
    expect(e.code).toBe('CHECKIN_CLOSED');
    expect(e.message).toMatch(/09:00 WITA/);
    expect(e.message).toMatch(/1 jam/);
  });
  test('today(): alasan CHECKIN_CLOSED selama shift berjalan, SHIFT_ENDED setelahnya', async () => {
    setup(['2026-12-02', pagi]);
    const t = await svc.today('u1', w('2026-12-02', 10));
    expect(t.canCheckIn).toBe(false);
    expect(t.reason).toBe('CHECKIN_CLOSED');
    expect(t.window.closesAt).toBe(w('2026-12-02', 9).toISOString());
    expect(t.window.shiftEndsAt).toBe(w('2026-12-02', 16).toISOString());
    expect((await svc.today('u1', w('2026-12-02', 16, 1))).reason).toBe('SHIFT_ENDED');
  });
  test('sudah masuk sebelum ditutup: tombol keluar tetap sampai 4 jam setelah shift selesai', async () => {
    setup(['2026-12-02', pagi]);
    await svc.checkIn(U, LOC, '', w('2026-12-02', 8, 10));
    const t = await svc.today('u1', w('2026-12-02', 15));
    expect(t.canCheckOut).toBe(true);
    expect(t.reason).toBeNull();
  });
  test('batas mengikuti aturan owner (late_absent_min = 90)', async () => {
    setup(['2026-12-02', pagi]);
    fake.db.rules.late_absent_min = 90;
    const r = await svc.checkIn(U, LOC, '', w('2026-12-02', 9, 15));
    expect(r.lateMinutes).toBe(75);
  });
});

describe('perangkat berbeda (indikasi titip presensi)', () => {
  test('presensi dari perangkat lain ditandai DEVICE_CHANGED; perangkat sama tidak', async () => {
    setup(['2026-12-02', pagi], ['2026-12-03', pagi], ['2026-12-04', pagi]);
    await svc.checkIn(U, LOC, { userAgent: 'A', id: 'dev-1' }, w('2026-12-02', 8));
    const same = await svc.checkIn(U, LOC, { userAgent: 'A', id: 'dev-1' }, w('2026-12-03', 8));
    expect(same.attendance.aiReasons).not.toContain('DEVICE_CHANGED');
    const other = await svc.checkIn(U, LOC, { userAgent: 'B', id: 'dev-2' }, w('2026-12-04', 8));
    expect(other.attendance.aiReasons).toContain('DEVICE_CHANGED');
    expect(other.attendance.isSuspicious).toBe(true);
  });
});

describe('geofence (dihitung lokal)', () => {
  test('di luar radius -> ditandai OUTSIDE_GEOFENCE walau AI hanya memberi hasil wajar', async () => {
    setup(['2026-12-02', pagi]);
    fake.db.rules = {
      geofence_enabled: true,
      geofence_lat: 0.1337,
      geofence_lng: 117.4753,
      geofence_radius_m: 150,
    };
    const r = await svc.checkIn(
      U,
      { lat: 0.1437, lng: 117.4753, accuracy: 10 },
      '',
      w('2026-12-02', 8),
    ); // ± 1,1 km
    expect(r.attendance.isSuspicious).toBe(true);
    expect(r.attendance.aiReasons).toContain('OUTSIDE_GEOFENCE');
    expect(r.attendance.inRadius).toBe(false);
    expect(r.attendance.inDistanceM).toBeGreaterThan(1000);
  });
  test('di dalam radius & geofence mati -> tidak ditandai', async () => {
    setup(['2026-12-02', pagi]);
    const r = await svc.checkIn(
      U,
      { lat: 0.1337, lng: 117.4753, accuracy: 10 },
      '',
      w('2026-12-02', 8),
    );
    expect(r.attendance.isSuspicious).toBe(false);
    expect(r.attendance.inRadius).toBeNull();
  });
});

describe('koreksi presensi oleh owner', () => {
  const base = {
    userId: 'u1',
    workDate: '2026-12-01',
    checkInTime: '08:10',
    checkOutTime: '16:00',
    note: 'Ponsel mati',
  };
  test('membuat presensi manual: telat dihitung dari shift, source manual', async () => {
    setup(['2026-12-01', pagi]);
    const r = await svc.manualCorrection(owner, base, w('2026-12-02', 10));
    expect(r.lateMinutes).toBe(10);
    expect(r.source).toBe('manual');
    expect(r.reviewNote).toBe('Ponsel mati');
    expect(fake.db.audit.some((a) => a.action === 'manual_attendance')).toBe(true);
  });
  test('mengoreksi presensi yang ada (tidak membuat baris ganda); keluar lewat tengah malam', async () => {
    setup(['2026-12-01', malam]);
    await svc.manualCorrection(
      owner,
      { ...base, checkInTime: '16:00', checkOutTime: null },
      w('2026-12-02', 10),
    );
    const r = await svc.manualCorrection(
      owner,
      { ...base, checkInTime: '16:00', checkOutTime: '00:10' },
      w('2026-12-02', 10),
    );
    expect(fake.db.attendance).toHaveLength(1);
    expect(r.checkOutAt.toISOString()).toBe(w('2026-12-02', 0, 10).toISOString());
  });
  test('tanpa jadwal / masa depan / bulan terkunci ditolak', async () => {
    setup();
    expect((await fail(svc.manualCorrection(owner, base, w('2026-12-02', 10)))).code).toBe(
      'NO_SCHEDULE',
    );
    setup(['2026-12-05', pagi]);
    expect(
      (
        await fail(
          svc.manualCorrection(owner, { ...base, workDate: '2026-12-05' }, w('2026-12-02', 10)),
        )
      ).code,
    ).toBe('VALIDATION_ERROR');
    setup(['2026-12-01', pagi]);
    fake.db.snapshots.push({ month: '2026-12' });
    expect((await fail(svc.manualCorrection(owner, base, w('2026-12-02', 10)))).code).toBe(
      'MONTH_LOCKED',
    );
  });
  test('karyawan tidak ada -> NOT_FOUND', async () => {
    setup(['2026-12-01', pagi]);
    expect(
      (await fail(svc.manualCorrection(owner, { ...base, userId: 'zzz' }, w('2026-12-02', 10))))
        .code,
    ).toBe('NOT_FOUND');
  });
});
