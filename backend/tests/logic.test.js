const T = require('../src/lib/time');
const { analyze, analyzeStub } = require('../src/services/aiService');
const config = require('../src/config');
const { resolveCheckInTarget } = require('../src/services/attendanceService');
const { faqMatch } = require('../src/services/chatbotService');
const { toCsv } = require('../src/lib/csv');
const DEFAULTS = require('../src/lib/defaultRules');

const pagi = {
  name: 'Pagi',
  start_time: '08:00:00',
  end_time: '16:00:00',
  crosses_midnight: false,
};
const malam = { name: 'Malam', start_time: '16:00', end_time: '24:00', crosses_midnight: false };
const utc = (d, hm) => new Date(`${d}T${hm}:00Z`);

describe('waktu WITA', () => {
  test('23:30 UTC = hari berikutnya di WITA', () =>
    expect(T.witaDate(utc('2026-12-01', '23:30'))).toBe('2026-12-02'));
  test('08:03 WITA = 00:03 UTC', () =>
    expect(T.witaToUtc('2026-12-01', 483).toISOString()).toBe('2026-12-01T00:03:00.000Z'));
  test('shift Malam berakhir 24:00 = 00:00 WITA hari berikutnya', () =>
    expect(T.shiftBounds('2026-12-01', malam).end.toISOString()).toBe('2026-12-01T16:00:00.000Z'));
  test('shift lewat tengah malam menambah satu hari', () =>
    expect(
      T.shiftBounds('2026-12-01', {
        start_time: '22:00',
        end_time: '06:00',
        crosses_midnight: true,
      }).end.toISOString(),
    ).toBe('2026-12-01T22:00:00.000Z'));
  test('jam selesai lebih awal = lewat tengah malam, walau tanpa centang', () =>
    expect(
      T.shiftBounds('2026-12-06', {
        start_time: '23:00',
        end_time: '07:00',
        crosses_midnight: false,
      }).end.toISOString(),
    ).toBe('2026-12-06T23:00:00.000Z'));
  test('validasi tanggal & bulan', () => {
    expect(T.isValidDate('2026-02-30')).toBe(false);
    expect(T.isValidDate('2026-02-28')).toBe(true);
    expect(T.isMonth('2026-13')).toBe(false);
  });
});

describe('resolveCheckInTarget (jendela presensi)', () => {
  const cand = [{ workDate: '2026-12-01', shift: pagi }];
  test('tanpa jadwal -> NO_SCHEDULE', () =>
    expect(resolveCheckInTarget(utc('2026-12-01', '00:00'), [], DEFAULTS).error).toBe(
      'NO_SCHEDULE',
    ));
  test('61 menit sebelum shift -> di luar jendela', () =>
    expect(resolveCheckInTarget(T.witaToUtc('2026-12-01', 8 * 60 - 61), cand, DEFAULTS).error).toBe(
      'OUTSIDE_CHECKIN_WINDOW',
    ));
  test('60 menit sebelum shift -> diterima', () =>
    expect(
      resolveCheckInTarget(T.witaToUtc('2026-12-01', 8 * 60 - 60), cand, DEFAULTS).workDate,
    ).toBe('2026-12-01'));
  test('setelah shift selesai -> ditolak', () =>
    expect(resolveCheckInTarget(T.witaToUtc('2026-12-01', 16 * 60 + 1), cand, DEFAULTS).error).toBe(
      'OUTSIDE_CHECKIN_WINDOW',
    ));
});

describe('shift malam tanpa centang (23:00–07:00)', () => {
  const tes = { name: 'Tes', start_time: '23:00', end_time: '07:00', crosses_midnight: false };
  const cand = [{ workDate: '2026-12-06', shift: tes }];
  test('23:04 WITA bisa presensi masuk', () =>
    expect(
      resolveCheckInTarget(T.witaToUtc('2026-12-06', 23 * 60 + 4), cand, DEFAULTS).workDate,
    ).toBe('2026-12-06'));
  test('crossesMidnight diturunkan dari jam', () => {
    const { crossesMidnight } = require('../src/services/shiftService');
    expect(crossesMidnight('23:00', '07:00')).toBe(true);
    expect(crossesMidnight('16:00', '24:00')).toBe(false);
    expect(crossesMidnight('08:00', '16:00')).toBe(false);
  });
});

describe('format durasi', () => {
  test('menit, jam, jam + menit', () => {
    expect(T.formatDuration(45)).toBe('45 menit');
    expect(T.formatDuration(60)).toBe('1 jam');
    expect(T.formatDuration(170)).toBe('2 jam 50 menit');
    expect(T.formatDuration(0)).toBe('0 menit');
  });
});

describe('stub penandaan presensi', () => {
  const base = {
    attendanceId: 'a',
    checkInAt: '2026-12-01T00:05:00Z',
    shiftStart: '2026-12-01T00:00:00Z',
    lat: 0.1337,
    lng: 117.4753,
    accuracyM: 12,
  };
  test('presensi wajar tidak ditandai', () => expect(analyzeStub(base).isSuspicious).toBe(false));
  test('akurasi > 100 m -> LOW_ACCURACY', () =>
    expect(analyzeStub({ ...base, accuracyM: 250 }).reasons).toEqual(['LOW_ACCURACY']));
  test('pindah ~2.700 km dalam 10 jam -> IMPOSSIBLE_SPEED', () =>
    expect(
      analyzeStub({
        ...base,
        lat: -8.49,
        lng: 140.4,
        previous: { checkInAt: '2026-11-30T14:05:00Z', lat: 0.1337, lng: 117.4753 },
      }).reasons,
    ).toEqual(['IMPOSSIBLE_SPEED']));
  test('lebih dari 3 jam dari jadwal -> UNUSUAL_TIME', () =>
    expect(analyzeStub({ ...base, checkInAt: '2026-12-01T03:30:00Z' }).reasons).toEqual([
      'UNUSUAL_TIME',
    ]));
});

describe('layanan AI remote', () => {
  const realFetch = global.fetch;
  const realAi = { ...config.ai };
  afterEach(() => {
    global.fetch = realFetch;
    Object.assign(config.ai, realAi);
  });
  const input = { attendanceId: 'a', lat: 0.2, lng: 117.5, accuracyM: 10 };
  const geofence = { enabled: false, lat: 0.1337, lng: 117.4753, radiusM: 150 };

  test('mengirim pengaturan geofence ke layanan AI', async () => {
    let sent;
    Object.assign(config.ai, { mode: 'remote', serviceUrl: 'http://ai.test' });
    global.fetch = async (url, init) => {
      sent = { url, body: JSON.parse(init.body) };
      return { ok: true, status: 200, json: async () => ({ isSuspicious: false, reasons: [] }) };
    };
    const out = await analyze(input, { geofence });
    expect(out.status).toBe('ok');
    expect(sent.url).toBe('http://ai.test/v1/attendance/anomaly');
    expect(sent.body.geofence).toEqual(geofence);
    expect(sent.body.attendanceId).toBe('a');
  });

  test('layanan AI mati -> presensi tetap jalan (unavailable)', async () => {
    Object.assign(config.ai, { mode: 'remote', serviceUrl: 'http://ai.test' });
    global.fetch = async () => {
      throw new Error('ECONNREFUSED');
    };
    const out = await analyze(input, { geofence });
    expect(out.status).toBe('unavailable');
  });
});

describe('chatbot FAQ & CSV', () => {
  test('FAQ menjawab kasbon', () =>
    expect(faqMatch('Bagaimana cara ajukan kasbon?')).toMatch(/Kasbon/));
  test('"berapa potongan terlambat" -> aturan denda, bukan slip', () => {
    const a = faqMatch('berapa potongan terlambat');
    expect(a).toMatch(/20 menit/);
    expect(a).toMatch(/5\.000/);
  });
  test('"batas pengajuan izin kasbon" -> batas kasbon', () =>
    expect(faqMatch('berapa batas pengajuan izin kasbon')).toMatch(/Batas kasbon/));
  test('FAQ memakai nilai aturan yang diberikan', () =>
    expect(faqMatch('berapa denda telat', { ...DEFAULTS, late_step_fine: 7000 })).toMatch(
      /7\.000/,
    ));
  test('pertanyaan di luar konteks tidak cocok FAQ', () =>
    expect(faqMatch('Siapa presiden Amerika?')).toBeNull());
  test('CSV: koma/kutip di-escape dan formula dinetralkan', () => {
    const csv = toCsv([{ a: 'x,"y"', b: '=1+1' }], ['a', 'b']);
    expect(csv).toMatch(/"x,""y"""/);
    expect(csv).toMatch(/'=1\+1/);
  });
});
