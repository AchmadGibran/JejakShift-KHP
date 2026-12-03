// Generator DATA CONTOH deterministik (PRNG tetap). Murni: tanpa DB. Semua nama fiktif.
const T = require('../src/lib/time');
const { analyzeStub } = require('../src/services/aiService');

const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function generateDataset({ today, seed = 20261012 } = {}) {
  const rnd = mulberry32(seed);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const uuid = () => {
    const h = Array.from({ length: 32 }, () => int(0, 15).toString(16));
    h[12] = '4';
    h[16] = '89ab'[int(0, 3)];
    return `${h.slice(0, 8).join('')}-${h.slice(8, 12).join('')}-${h.slice(12, 16).join('')}-${h.slice(16, 20).join('')}-${h.slice(20).join('')}`;
  };
  const thisMonth = today.slice(0, 7);
  const [m2, m1, m0, mn] = [-2, -1, 0, 1].map((n) => T.addMonths(thisMonth, n));

  const shifts = [
    { id: uuid(), name: 'Pagi', start_time: '08:00', end_time: '16:00', crosses_midnight: false },
    { id: uuid(), name: 'Siang', start_time: '12:00', end_time: '20:00', crosses_midnight: false },
    { id: uuid(), name: 'Malam', start_time: '16:00', end_time: '24:00', crosses_midnight: false },
  ];
  const owner = {
    id: uuid(),
    username: 'owner',
    name: 'Owner Demo',
    role: 'owner',
    daily_wage: 0,
    phone: null,
    is_active: true,
  };
  const defs = [
    ['raka', 'Raka Pratama', 120000],
    ['sari', 'Sari Lestari', 110000],
    ['dimas', 'Dimas Anggara', 130000],
    ['nia', 'Nia Kurniasih', 115000],
    ['bayu', 'Bayu Setiawan', 125000],
  ];
  const employees = defs.map(([username, name, daily_wage]) => ({
    id: uuid(),
    username,
    name,
    role: 'employee',
    daily_wage,
    phone: null,
    is_active: true,
  }));

  const base = { lat: 0.1337, lng: 117.4753 };
  const dates = [];
  for (let d = `${m2}-01`; d <= T.monthRange(mn).last; d = T.addDays(d, 1))
    if (T.weekday(d) !== 0) dates.push(d);

  const schedules = [];
  const attendance = [];
  const requests = [];
  const REASONS = {
    izin: ['Keperluan keluarga', 'Mengurus dokumen', 'Acara keluarga'],
    sakit: ['Demam', 'Sakit kepala', 'Flu'],
  };
  const pick = (a) => a[int(0, a.length - 1)];
  const mkRequest = (u, type, date, status) => ({
    id: uuid(),
    user_id: u.id,
    type,
    start_date: date,
    end_date: date,
    reason: pick(REASONS[type]),
    amount: null,
    status,
    decided_by: status === 'pending' ? null : owner.id,
    decided_at: status === 'pending' ? null : T.witaToUtc(T.addDays(date, -1), 600),
    decision_note:
      status === 'rejected' ? 'Stok karyawan shift itu tidak cukup (data contoh)' : null,
    deduct_month: null,
    created_at: T.witaToUtc(T.addDays(date, -2), 540),
  });

  employees.forEach((u, ei) => {
    let prev = null;
    const mine = dates.filter(
      (d) =>
        !(ei === 0 && d.startsWith(m1) && dates.filter((x) => x.startsWith(m1)).indexOf(d) >= 25),
    );
    mine.forEach((date) => {
      const shift = shifts[(ei + Math.floor(Date.parse(date) / 86400000 / 7)) % 3];
      schedules.push({ id: uuid(), user_id: u.id, work_date: date, shift_id: shift.id });
      if (date >= today) return;
      const golden = ei === 0 && date.startsWith(m1);
      const gi = golden ? dates.filter((x) => x.startsWith(m1)).indexOf(date) : -1;
      let outcome = 'present';
      let late = 0;
      if (golden) {
        if (gi === 2) late = 25;
        else if (gi === 9) late = 45;
        else if (gi === 16) outcome = 'izin_rejected';
      } else {
        const r = rnd();
        if (r < 0.03) outcome = 'absent';
        else if (r < 0.06) outcome = 'sakit';
        else if (r < 0.09) outcome = 'izin';
        else if (r < 0.11) outcome = 'izin_rejected';
        else if (rnd() < 0.18) {
          const w = rnd();
          late = w < 0.5 ? int(1, 20) : w < 0.85 ? int(21, 40) : int(41, 75);
        }
      }
      if (outcome === 'sakit') requests.push(mkRequest(u, 'sakit', date, 'approved'));
      if (outcome === 'izin') requests.push(mkRequest(u, 'izin', date, 'approved'));
      if (outcome === 'izin_rejected') requests.push(mkRequest(u, 'izin', date, 'rejected'));
      if (outcome !== 'present') return;

      const { start, end } = T.shiftBounds(date, shift);
      let lat = base.lat + (rnd() - 0.5) * 0.0008;
      let lng = base.lng + (rnd() - 0.5) * 0.0008;
      let acc = 5 + rnd() * 30;
      if (!golden && rnd() < 0.04) {
        const kind = int(0, 2);
        if (kind === 0) acc = 180 + rnd() * 270;
        else if (kind === 1) {
          lat = -8.49;
          lng = 140.4;
        } else late = int(200, 260);
      }
      const checkIn =
        late > 0
          ? new Date(start.getTime() + late * 60000 + int(0, 59) * 1000)
          : new Date(start.getTime() - int(0, 25) * 60000);
      const lateMinutes = Math.max(0, Math.floor((checkIn - start) / 60000));
      const row = {
        id: uuid(),
        user_id: u.id,
        work_date: date,
        shift_id: shift.id,
        check_in_at: checkIn,
        check_out_at: new Date(end.getTime() + int(0, 10) * 60000),
        late_minutes: lateMinutes,
        in_lat: +lat.toFixed(6),
        in_lng: +lng.toFixed(6),
        in_accuracy_m: +acc.toFixed(1),
        out_lat: +lat.toFixed(6),
        out_lng: +lng.toFixed(6),
        out_accuracy_m: +acc.toFixed(1),
        user_agent: 'DATA CONTOH',
      };
      const res = analyzeStub({
        attendanceId: row.id,
        employeeId: u.id,
        checkInAt: checkIn.toISOString(),
        shiftStart: start.toISOString(),
        lateMinutes,
        lat: row.in_lat,
        lng: row.in_lng,
        accuracyM: row.in_accuracy_m,
        previous: prev
          ? { checkInAt: prev.check_in_at.toISOString(), lat: prev.in_lat, lng: prev.in_lng }
          : null,
      });
      Object.assign(row, {
        ai_status: 'ok',
        is_suspicious: res.isSuspicious,
        ai_score: res.score,
        ai_reasons: res.reasons,
        ai_checked_at: checkIn,
        owner_review: res.isSuspicious && rnd() < 0.4 ? (rnd() < 0.5 ? 'valid' : 'invalid') : null,
        review_note: null,
      });
      attendance.push(row);
      prev = row;
    });
  });

  // Kasbon (disetujui, dipotong sekali penuh pada bulan keputusan) + satu pending + satu izin pending
  const kasbon = (u, amount, month, status, createdAt, decidedAt) =>
    requests.push({
      id: uuid(),
      user_id: u.id,
      type: 'kasbon',
      start_date: null,
      end_date: null,
      reason: 'Kebutuhan mendesak (data contoh)',
      amount,
      status,
      decided_by: status === 'pending' ? null : owner.id,
      decided_at: decidedAt || null,
      decision_note: null,
      deduct_month: status === 'approved' ? month : null,
      created_at: createdAt,
    });
  kasbon(
    employees[0],
    200000,
    m1,
    'approved',
    T.witaToUtc(`${m1}-08`, 600),
    T.witaToUtc(`${m1}-09`, 600),
  ); // skenario emas
  [1, 2, 3, 4].forEach((i) => {
    const m = rnd() < 0.5 ? m1 : m2;
    kasbon(
      employees[i],
      int(2, 8) * 50000,
      m,
      'approved',
      T.witaToUtc(`${m}-09`, 600),
      T.witaToUtc(`${m}-10`, 600),
    );
  });
  kasbon(employees[3], 300000, m0, 'pending', T.witaToUtc(today, 540));
  const fut = schedules.find(
    (s) => s.user_id === employees[2].id && s.work_date >= T.addDays(today, 2),
  );
  if (fut) requests.push(mkRequest(employees[2], 'izin', fut.work_date, 'pending'));

  return {
    today,
    months: { m2, m1, m0, mn },
    owner,
    employees,
    shifts,
    schedules,
    attendance,
    requests,
  };
}

module.exports = { generateDataset };
