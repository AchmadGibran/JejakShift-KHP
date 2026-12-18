// Token dasbor (Streamlit): berumur pendek, hanya untuk dua rute, tidak bisa dipakai di tempat lain.
jest.mock('../src/db/pool', () => require('./helpers/fakeDb'));
const fake = require('./helpers/fakeDb');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const reports = require('../src/services/reportService');
const schedules = require('../src/services/scheduleService');
const { signDashboardToken, DASHBOARD_TTL_SECONDS } = require('../src/middleware/auth');

const OWNER = '11111111-1111-4111-8111-111111111111';
const EMPLOYEE = '22222222-2222-4222-8222-222222222222';
fake.reset();
fake.db.users[OWNER] = { id: OWNER, role: 'owner', name: 'Owner', is_active: true };
fake.db.users[EMPLOYEE] = { id: EMPLOYEE, role: 'employee', name: 'Karyawan', is_active: true };

const sign = (id, role, extra = {}, expiresIn = '1h') =>
  jwt.sign({ role, name: role, ...extra }, process.env.JWT_SECRET, { subject: id, expiresIn });
const ownerToken = () => sign(OWNER, 'owner');
const dashToken = () => signDashboardToken({ id: OWNER, role: 'owner', name: 'Owner' });
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

afterEach(() => jest.restoreAllMocks());

describe('POST /auth/dashboard-token', () => {
  test('owner menerima token ber-scope dengan masa berlaku pendek', async () => {
    const res = await request(app).post('/api/v1/auth/dashboard-token').set(bearer(ownerToken()));
    expect(res.status).toBe(200);
    expect(res.body.data.expiresIn).toBe(DASHBOARD_TTL_SECONDS);
    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
    expect(payload.scope).toBe('dashboard');
    expect(payload.sub).toBe(OWNER);
    expect(payload.exp - payload.iat).toBe(DASHBOARD_TTL_SECONDS);
  });
  test('karyawan ditolak (403)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/dashboard-token')
      .set(bearer(sign(EMPLOYEE, 'employee')));
    expect(res.status).toBe(403);
  });
  test('tanpa login ditolak (401)', async () => {
    expect((await request(app).post('/api/v1/auth/dashboard-token')).status).toBe(401);
  });
  test('token dasbor tidak bisa menerbitkan token dasbor lagi', async () => {
    const res = await request(app).post('/api/v1/auth/dashboard-token').set(bearer(dashToken()));
    expect(res.status).toBe(403);
  });
});

describe('batas rute token dasbor', () => {
  test.each([
    ['get', '/api/v1/employees'],
    ['get', '/api/v1/payroll?month=2026-11'],
    ['get', '/api/v1/reports/payroll.csv?month=2026-11'],
    ['get', '/api/v1/auth/me'],
    ['put', '/api/v1/settings/rules'],
    ['post', '/api/v1/payroll/finalize'],
    ['post', '/api/v1/schedules/apply'],
    ['patch', '/api/v1/employees/x/active'],
  ])('%s %s -> 403', async (method, url) => {
    const res = await request(app)[method](url).set(bearer(dashToken())).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('GET /reports/dashboard diizinkan', async () => {
    jest.spyOn(reports, 'dashboard').mockResolvedValue({ days: [], payroll: [] });
    const res = await request(app).get('/api/v1/reports/dashboard').set(bearer(dashToken()));
    expect(res.status).toBe(200);
    expect(reports.dashboard).toHaveBeenCalledWith(4);
  });
  test('jumlah bulan divalidasi (1-12)', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard?months=99')
      .set(bearer(dashToken()));
    expect(res.status).toBe(400);
  });
  test('token owner biasa tetap boleh memanggil dasbor', async () => {
    jest.spyOn(reports, 'dashboard').mockResolvedValue({ days: [], payroll: [] });
    const res = await request(app).get('/api/v1/reports/dashboard').set(bearer(ownerToken()));
    expect(res.status).toBe(200);
  });
  test('karyawan tidak boleh membaca data dasbor', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard')
      .set(bearer(sign(EMPLOYEE, 'employee')));
    expect(res.status).toBe(403);
  });
});

describe('PUT /schedules lewat token dasbor', () => {
  const cell = { userId: EMPLOYEE, date: '2099-01-05', shiftId: null };
  test('array jadwal diteruskan ke layanan dengan scope dasbor', async () => {
    jest.spyOn(schedules, 'bulkUpdate').mockResolvedValue({ updated: 1 });
    const res = await request(app).put('/api/v1/schedules').set(bearer(dashToken())).send([cell]);
    expect(res.status).toBe(200);
    expect(schedules.bulkUpdate.mock.calls[0][0].scope).toBe('dashboard');
  });
  test('bentuk {items: [...]} ditolak dengan pesan berbahasa Indonesia', async () => {
    const res = await request(app)
      .put('/api/v1/schedules')
      .set(bearer(dashToken()))
      .send({ items: [cell] });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/daftar/);
  });
  test('tanggal lampau ditolak untuk token dasbor, sebelum menyentuh database', async () => {
    const res = await request(app)
      .put('/api/v1/schedules')
      .set(bearer(dashToken()))
      .send([{ ...cell, date: '2020-01-01' }]);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/mulai hari ini/);
  });
});

describe('token ber-scope tidak bisa dipalsukan', () => {
  test('scope selain dashboard ditolak', async () => {
    const t = sign(OWNER, 'owner', { scope: 'admin' });
    expect((await request(app).get('/api/v1/employees').set(bearer(t))).status).toBe(403);
  });
  test('token dasbor lewat cookie ditolak', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard')
      .set('Cookie', `khp_session=${dashToken()}`);
    expect(res.status).toBe(403);
  });
  test('token dasbor kedaluwarsa -> 401', async () => {
    const t = sign(OWNER, 'owner', { scope: 'dashboard' }, -10);
    expect((await request(app).get('/api/v1/reports/dashboard').set(bearer(t))).status).toBe(401);
  });
  test('akun owner dinonaktifkan -> token dasbor ikut mati', async () => {
    fake.db.users[OWNER].is_active = false;
    try {
      const res = await request(app).get('/api/v1/reports/dashboard').set(bearer(dashToken()));
      expect(res.status).toBe(401);
    } finally {
      fake.db.users[OWNER].is_active = true;
    }
  });
});
