// Tes pengerasan keamanan: sesi cookie + CSRF, sesi lama berakhir setelah ganti sandi, opsi SSL database,
// dan aturan penguncian bulan. Memakai DB TIRUAN (tests/helpers/fakeDb.js).
jest.mock('../src/db/pool', () => ({
  ...require('./helpers/fakeDb'),
  connectionOptions: jest.requireActual('../src/db/pool').connectionOptions,
}));
const fake = require('./helpers/fakeDb');
const { authenticate, signToken, invalidateUser } = require('../src/middleware/auth');
const { connectionOptions } = require('../src/db/pool');
const { finalizeMonth } = require('../src/services/payrollService');
const { monthsBetween } = require('../src/services/requestService');
const { witaMonth, addMonths } = require('../src/lib/time');

const run = (req) =>
  new Promise((resolve) => {
    const full = {
      method: 'GET',
      headers: {},
      get: (name) => full.headers[name.toLowerCase()],
      ...req,
    };
    authenticate(full, {}, (err) => resolve({ err, req: full }));
  });

const mkUser = (extra = {}) => {
  fake.reset();
  fake.db.users.u1 = { id: 'u1', role: 'employee', name: 'Raka', is_active: true, ...extra };
  invalidateUser();
  return signToken(fake.db.users.u1);
};

describe('sesi cookie httpOnly', () => {
  test('GET dengan cookie sesi lolos', async () => {
    const token = mkUser();
    const { err, req } = await run({ headers: { cookie: `lain=1; khp_session=${token}` } });
    expect(err).toBeFalsy();
    expect(req.user.id).toBe('u1');
  });
  test('POST dengan cookie tanpa X-Requested-With ditolak (CSRF)', async () => {
    const token = mkUser();
    const { err } = await run({ method: 'POST', headers: { cookie: `khp_session=${token}` } });
    expect(err.code).toBe('FORBIDDEN');
  });
  test('POST dengan cookie + X-Requested-With lolos', async () => {
    const token = mkUser();
    const headers = { cookie: `khp_session=${token}`, 'x-requested-with': 'XMLHttpRequest' };
    expect((await run({ method: 'POST', headers })).err).toBeFalsy();
  });
  test('POST dengan Bearer tidak butuh header CSRF', async () => {
    const token = mkUser();
    expect(
      (await run({ method: 'POST', headers: { authorization: `Bearer ${token}` } })).err,
    ).toBeFalsy();
  });
});

describe('ganti kata sandi mengakhiri sesi lama', () => {
  test('token terbit sebelum password_changed_at ditolak', async () => {
    const token = mkUser();
    fake.db.users.u1.password_changed_at = new Date(Date.now() + 5000);
    invalidateUser('u1');
    const { err } = await run({ headers: { authorization: `Bearer ${token}` } });
    expect(err.code).toBe('UNAUTHENTICATED');
    expect(err.message).toMatch(/sandi/);
  });
  test('token terbit setelah ganti sandi diterima', async () => {
    const token = mkUser({ password_changed_at: new Date(Date.now() - 60000) });
    expect((await run({ headers: { authorization: `Bearer ${token}` } })).err).toBeFalsy();
  });
});

describe('opsi SSL database (Supabase)', () => {
  const url =
    'postgresql://u:p@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require';
  test('dengan CA: verifikasi penuh dan sslmode dibuang dari URL', () => {
    const opts = connectionOptions({ url, caCert: 'PEM', sslMode: 'auto' });
    expect(opts.ssl).toEqual({ ca: 'PEM', rejectUnauthorized: true });
    expect(opts.connectionString).not.toContain('sslmode');
  });
  test('no-verify: tetap terenkripsi tanpa verifikasi', () => {
    expect(connectionOptions({ url, sslMode: 'no-verify' }).ssl).toEqual({
      rejectUnauthorized: false,
    });
  });
  test('auto tanpa CA: URL apa adanya (PostgreSQL lokal)', () => {
    expect(connectionOptions({ url, sslMode: 'auto' })).toEqual({ connectionString: url });
  });
  test('tanpa DATABASE_URL -> galat jelas', () => {
    expect(() => connectionOptions({ sslMode: 'auto' })).toThrow(/DATABASE_URL/);
  });
});

describe('penguncian gaji', () => {
  test('bulan berjalan belum bisa dikunci', async () => {
    const err = await finalizeMonth(witaMonth(), 'o1').then(
      () => null,
      (e) => e,
    );
    expect(err.code).toBe('VALIDATION_ERROR');
  });
  test('bulan depan belum bisa dikunci', async () => {
    const err = await finalizeMonth(addMonths(witaMonth(), 1), 'o1').then(
      () => null,
      (e) => e,
    );
    expect(err.code).toBe('VALIDATION_ERROR');
  });
  test('rentang izin lintas bulan dicek per bulan', () => {
    expect(monthsBetween('2026-11-29', '2026-12-02')).toEqual(['2026-11', '2026-12']);
    expect(monthsBetween('2026-12-01', '2026-12-31')).toEqual(['2026-12']);
  });
});

describe('kunci rate limit global', () => {
  const jwt = require('jsonwebtoken');
  const { sessionOrIp } = require('../src/lib/rateLimit');
  const make = (headers) => ({ headers, ip: '203.0.113.9' });
  test('token valid -> keranjang per pengguna', () => {
    const t = jwt.sign({ role: 'owner' }, process.env.JWT_SECRET, { subject: 'abc' });
    expect(sessionOrIp(make({ authorization: `Bearer ${t}` }))).toBe('user:abc');
  });
  test('token palsu atau acak -> jatuh ke IP, tidak bisa dipakai menghindari batas', () => {
    expect(sessionOrIp(make({ authorization: 'Bearer palsu-1' }))).toBe('ip:203.0.113.9');
    expect(sessionOrIp(make({ authorization: 'Bearer palsu-2' }))).toBe('ip:203.0.113.9');
    expect(sessionOrIp(make({}))).toBe('ip:203.0.113.9');
  });
  test('token ditandatangani rahasia lain -> IP', () => {
    const t = jwt.sign({ role: 'owner' }, 'rahasia-lain-rahasia-lain-rahasia-lain!', {
      subject: 'x',
    });
    expect(sessionOrIp(make({ authorization: `Bearer ${t}` }))).toBe('ip:203.0.113.9');
  });
});
