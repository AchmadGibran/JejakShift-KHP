// Verifikasi wajah opsional: aturan owner, pemanggilan layanan AI, penandaan, dan batas data foto.
jest.mock('../src/db/pool', () => require('./helpers/fakeDb'));
const fake = require('./helpers/fakeDb');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const config = require('../src/config');
const ai = require('../src/services/aiService');
const svc = require('../src/services/attendanceService');
const schemas = require('../src/validators/schemas');
const { validate } = require('../src/middleware/validate');
const T = require('../src/lib/time');

const w = (d, h, m = 0) => T.witaToUtc(d, h * 60 + m);
const pagi = {
  id: 's1',
  name: 'Pagi',
  start_time: '08:00:00',
  end_time: '16:00:00',
  crosses_midnight: false,
};
const DAY = '2026-12-02';
const LOC = { lat: 0.1337, lng: 117.4753, accuracy: 10 };
const SELFIE =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkS';
const gibran = { id: 'u1', role: 'employee', username: 'gibran' };
const raka = { id: 'u2', role: 'employee', username: 'raka' };

const MATCH = {
  status: 'ok',
  result: { isMatch: true, confidence: 0.91, reason: 'FACE_MATCHED', modelVersion: 'face-x-v2' },
};
const mismatch = (reason) => ({
  status: 'ok',
  result: { isMatch: false, confidence: 0.4, reason, modelVersion: 'face-x-v2' },
});

function setup({ faceOn = true } = {}) {
  fake.reset();
  for (const u of [gibran, raka]) {
    fake.db.users[u.id] = { ...u, name: u.username, is_active: true };
    fake.db.schedules.push({ user_id: u.id, work_date: DAY, shift: pagi });
  }
  if (faceOn) fake.db.rules.face_check_enabled = true;
}

afterEach(() => jest.restoreAllMocks());

describe('verifikasi wajah saat presensi masuk', () => {
  test('mati (bawaan): foto diabaikan, layanan wajah tidak dipanggil', async () => {
    setup({ faceOn: false });
    const spy = jest.spyOn(ai, 'verifyFace');
    const r = await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(spy).not.toHaveBeenCalled();
    expect(r.face).toBeNull();
    expect(r.attendance.aiReasons).toEqual([]);
  });

  test('menyala + wajah cocok: tidak ditandai, label akun dikirim sebagai expectedEmployeeId', async () => {
    setup();
    const spy = jest.spyOn(ai, 'verifyFace').mockResolvedValue(MATCH);
    const r = await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ expectedEmployeeId: 'gibran', imageBase64: SELFIE }),
    );
    expect(r.face).toEqual({ status: 'matched', confidence: 0.91 });
    expect(r.attendance.isSuspicious).toBe(false);
    expect(r.attendance.aiReasons).toEqual([]);
  });

  test.each([
    ['EMPLOYEE_MISMATCH', 'FACE_MISMATCH'],
    ['UNKNOWN_FACE', 'FACE_UNKNOWN'],
    ['LOW_CONFIDENCE', 'FACE_LOW_CONFIDENCE'],
    ['NO_FACE_DETECTED', 'FACE_NOT_DETECTED'],
  ])('tidak cocok (%s): presensi tetap tersimpan, ditandai %s', async (serviceReason, code) => {
    setup();
    jest.spyOn(ai, 'verifyFace').mockResolvedValue(mismatch(serviceReason));
    const r = await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(r.attendance.checkInAt).toBeTruthy();
    expect(r.attendance.isSuspicious).toBe(true);
    expect(r.attendance.aiReasons).toContain(code);
    expect(r.face.status).toBe('mismatch');
    // Siapa yang "dikira" model tidak boleh bocor ke karyawan.
    expect(JSON.stringify(r)).not.toMatch(/predicted/i);
  });

  test('tanpa foto (kamera ditolak): presensi tersimpan, ditandai FACE_NOT_PROVIDED', async () => {
    setup();
    const spy = jest.spyOn(ai, 'verifyFace');
    const r = await svc.checkIn(gibran, LOC, '', w(DAY, 8, 2));
    expect(spy).not.toHaveBeenCalled();
    expect(r.face).toEqual({ status: 'skipped', confidence: null });
    expect(r.attendance.isSuspicious).toBe(true);
    expect(r.attendance.aiReasons).toContain('FACE_NOT_PROVIDED');
  });

  test('layanan wajah mati: presensi tersimpan, hanya informasi (tidak ditandai)', async () => {
    setup();
    jest
      .spyOn(ai, 'verifyFace')
      .mockResolvedValue({ status: 'unavailable', message: 'tidak tersedia' });
    const r = await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(r.attendance.checkInAt).toBeTruthy();
    expect(r.attendance.aiReasons).toContain('FACE_UNAVAILABLE');
    expect(r.attendance.isSuspicious).toBe(false);
    expect(r.face.status).toBe('unavailable');
  });

  test('akun yang tidak dikenali model (raka) dilewati walau saklar menyala', async () => {
    setup();
    const spy = jest.spyOn(ai, 'verifyFace');
    const r = await svc.checkIn(raka, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(spy).not.toHaveBeenCalled();
    expect(r.face).toBeNull();
    expect(r.attendance.isSuspicious).toBe(false);
  });

  test('foto tidak pernah disimpan di database', async () => {
    setup();
    jest.spyOn(ai, 'verifyFace').mockResolvedValue(MATCH);
    await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    expect(JSON.stringify(fake.db)).not.toContain('/9j/4AAQ');
  });

  test('analisis ulang oleh owner tidak menghapus hasil wajah', async () => {
    setup();
    jest.spyOn(ai, 'verifyFace').mockResolvedValue(mismatch('EMPLOYEE_MISMATCH'));
    const r = await svc.checkIn(gibran, { ...LOC, selfie: SELFIE }, '', w(DAY, 8, 2));
    const again = await svc.reanalyze(r.attendance.id);
    expect(again.attendance.aiReasons).toContain('FACE_MISMATCH');
    expect(again.attendance.isSuspicious).toBe(true);
  });

  test('/attendance/today: faceCheck hanya true bila menyala DAN akun dikenali', async () => {
    setup();
    expect(await svc.faceCheckFor(gibran)).toBe(true);
    expect(await svc.faceCheckFor(raka)).toBe(false);
    fake.db.rules.face_check_enabled = false;
    expect(await svc.faceCheckFor(gibran)).toBe(false);
  });
});

describe('ai.verifyFace (panggilan ke layanan AI)', () => {
  const input = { attendanceId: 'a1', expectedEmployeeId: 'gibran', imageBase64: SELFIE };
  let before;
  beforeEach(() => {
    before = { mode: config.ai.mode, url: config.ai.serviceUrl };
    config.ai.mode = 'remote';
    config.ai.serviceUrl = 'http://ai.test';
  });
  afterEach(() => {
    Object.assign(config.ai, { mode: before.mode, serviceUrl: before.url });
    delete global.fetch;
  });
  const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

  test('cocok: meneruskan isi permintaan ke /v1/attendance/face-verify', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      reply(200, {
        isMatch: true,
        confidence: 0.93,
        reason: 'FACE_MATCHED',
        predictedEmployeeId: 'gibran',
        modelVersion: 'face-x-v2',
      }),
    );
    const out = await ai.verifyFace(input);
    expect(global.fetch.mock.calls[0][0]).toBe('http://ai.test/v1/attendance/face-verify');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual(input);
    expect(out.status).toBe('ok');
    expect(out.result).toEqual({
      isMatch: true,
      confidence: 0.93,
      reason: 'FACE_MATCHED',
      modelVersion: 'face-x-v2',
    });
    expect(out.result).not.toHaveProperty('predictedEmployeeId');
  });

  test('422 (gambar tidak terbaca) -> invalid; 5xx dan jaringan mati -> unavailable, tanpa ulang', async () => {
    global.fetch = jest.fn().mockResolvedValue(reply(422, {}));
    expect((await ai.verifyFace(input)).status).toBe('invalid');
    global.fetch = jest.fn().mockResolvedValue(reply(503, {}));
    expect((await ai.verifyFace(input)).status).toBe('unavailable');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNRESET'));
    expect((await ai.verifyFace(input)).status).toBe('unavailable');
  });

  test('mode stub (tanpa layanan AI) -> unavailable, tidak memanggil jaringan', async () => {
    config.ai.mode = 'stub';
    global.fetch = jest.fn();
    expect((await ai.verifyFace(input)).status).toBe('unavailable');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('faceReasonOf memetakan kode layanan ke kode aplikasi', () => {
    const r = (reason, isMatch = false) => ({ isMatch, reason });
    expect(ai.faceReasonOf(r('FACE_MATCHED', true))).toBeNull();
    expect(ai.faceReasonOf(r('EMPLOYEE_MISMATCH'))).toBe('FACE_MISMATCH');
    expect(ai.faceReasonOf(r('LOW_CONFIDENCE'))).toBe('FACE_LOW_CONFIDENCE');
    expect(ai.faceReasonOf(r('kode-baru-yang-belum-dikenal'))).toBe('FACE_MISMATCH');
  });
});

describe('skema dan batas data foto', () => {
  test('hanya JPEG base64 yang diterima; PNG, teks acak, dan terlalu besar ditolak', () => {
    expect(schemas.checkin.validate({ ...LOC, selfie: SELFIE }).error).toBeUndefined();
    expect(
      schemas.checkin.validate({ ...LOC, selfie: 'data:image/png;base64,AAAA' }).error,
    ).toBeDefined();
    expect(schemas.checkin.validate({ ...LOC, selfie: '<script>x</script>' }).error).toBeDefined();
    const big = `data:image/jpeg;base64,${'A'.repeat(schemas.SELFIE_MAX_CHARS)}`;
    expect(schemas.checkin.validate({ ...LOC, selfie: big }).error).toBeDefined();
  });

  test('pesan galat validasi tidak memuat isi foto', () => {
    const next = jest.fn();
    validate(schemas.checkin)(
      { body: { ...LOC, selfie: 'data:image/png;base64,RAHASIA123' } },
      {},
      next,
    );
    const err = next.mock.calls[0][0];
    expect(err).toBeTruthy();
    expect(JSON.stringify({ m: err.message, d: err.details })).not.toContain('RAHASIA123');
  });

  test('check-out tidak menerima foto (dibuang)', () => {
    const { value } = schemas.checkout.validate({ ...LOC, selfie: SELFIE }, { stripUnknown: true });
    expect(value).not.toHaveProperty('selfie');
  });
});

describe('batas ukuran body per rute', () => {
  const emp = '22222222-2222-4222-8222-222222222222';
  const bearer = () => ({
    Authorization: `Bearer ${jwt.sign({ role: 'employee', name: 'k' }, process.env.JWT_SECRET, { subject: emp, expiresIn: '1h' })}`,
  });
  beforeEach(() => {
    fake.reset();
    fake.db.users[emp] = {
      id: emp,
      role: 'employee',
      name: 'Karyawan',
      username: 'x',
      is_active: true,
    };
  });
  const selfieOf = (chars) => `data:image/jpeg;base64,${'A'.repeat(chars)}`;

  test('check-in menerima foto ±120 KB (lolos parser dan skema, berhenti di "tidak ada jadwal")', async () => {
    const res = await request(app)
      .post('/api/v1/attendance/check-in')
      .set(bearer())
      .send({ ...LOC, selfie: selfieOf(120000) });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('NO_SCHEDULE');
  });

  test('check-in menolak foto di atas batas skema (300.000 karakter) dengan 400', async () => {
    const res = await request(app)
      .post('/api/v1/attendance/check-in')
      .set(bearer())
      .send({ ...LOC, selfie: selfieOf(310000) });
    expect(res.status).toBe(400);
  });

  test('rute lain tetap dibatasi 50 KB (login dengan body 120 KB -> 413)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'a', password: 'x'.repeat(120000) });
    expect(res.status).toBe(413);
  });
});
