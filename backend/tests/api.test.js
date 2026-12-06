// Tes API tanpa DB: autentikasi, peran, dan validasi Joi terjadi sebelum query database.
jest.mock('../src/db/pool', () => require('./helpers/fakeDb'));
const fake = require('./helpers/fakeDb');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

const IDS = {
  owner: '11111111-1111-4111-8111-111111111111',
  employee: '22222222-2222-4222-8222-222222222222',
  off: '33333333-3333-4333-8333-333333333333',
};
fake.reset();
fake.db.users[IDS.owner] = { id: IDS.owner, role: 'owner', name: 'Owner', is_active: true };
fake.db.users[IDS.employee] = {
  id: IDS.employee,
  role: 'employee',
  name: 'Karyawan',
  is_active: true,
};
fake.db.users[IDS.off] = { id: IDS.off, role: 'employee', name: 'Nonaktif', is_active: false };
const token = (role) =>
  jwt.sign({ role, name: role }, process.env.JWT_SECRET, { subject: IDS[role], expiresIn: '1h' });
const auth = (role) => ({ Authorization: `Bearer ${token(role)}` });

describe('autentikasi & peran', () => {
  test('tanpa token -> 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/v1/employees');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
  test('token rusak -> 401', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
  test('token kedaluwarsa -> 401', async () => {
    const t = jwt.sign({ role: 'owner', name: 'x' }, process.env.JWT_SECRET, {
      subject: 'u',
      expiresIn: -10,
    });
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
  });
  test.each([
    ['get', '/api/v1/employees'],
    ['get', '/api/v1/payroll?month=2026-11'],
    ['put', '/api/v1/settings/rules'],
    ['get', '/api/v1/reports/payroll.csv?month=2026-11'],
  ])('karyawan membuka %s %s -> 403 FORBIDDEN', async (m, url) => {
    const res = await request(app)[m](url).set(auth('employee')).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
  test('owner tidak bisa presensi (khusus karyawan) -> 403', async () => {
    expect(
      (await request(app).post('/api/v1/attendance/check-in').set(auth('owner')).send({})).status,
    ).toBe(403);
  });
});

describe('akun nonaktif', () => {
  test('token akun nonaktif -> 401', async () => {
    const res = await request(app).get('/api/v1/attendance/today').set(auth('off'));
    expect(res.status).toBe(401);
  });
});

describe('validasi Joi (400 VALIDATION_ERROR dengan pesan Indonesia)', () => {
  const post = (body) => request(app).post('/api/v1/requests').set(auth('employee')).send(body);
  test('login tanpa kata sandi', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ username: 'owner' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('password');
  });
  test('alasan kosong ditolak', async () => {
    const res = await post({ type: 'izin', startDate: '2026-12-05', reason: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Alasan/);
  });
  test('nominal kasbon negatif ditolak', async () => {
    expect((await post({ type: 'kasbon', amount: -5000, reason: 'Butuh' })).status).toBe(400);
  });
  test('tanggal tidak valid ditolak', async () => {
    expect((await post({ type: 'sakit', startDate: '2026-02-30', reason: 'Demam' })).status).toBe(
      400,
    );
  });
  test('jenis pengajuan tidak dikenal ditolak', async () => {
    expect((await post({ type: 'cuti', reason: 'Liburan' })).status).toBe(400);
  });
  test('bulan payroll salah format ditolak (owner)', async () => {
    expect(
      (await request(app).get('/api/v1/payroll?month=2026-13').set(auth('owner'))).status,
    ).toBe(400);
  });
  test('pesan chatbot > 500 karakter ditolak', async () => {
    const res = await request(app)
      .post('/api/v1/chatbot/ask')
      .set(auth('employee'))
      .send({ message: 'a'.repeat(501) });
    expect(res.status).toBe(400);
  });
  test('aturan dengan nilai negatif ditolak (owner)', async () => {
    expect(
      (
        await request(app)
          .put('/api/v1/settings/rules')
          .set(auth('owner'))
          .send({ late_step_fine: -1 })
      ).status,
    ).toBe(400);
  });
});

describe('umum', () => {
  test('rute tidak ada -> 404 JSON', async () => {
    const res = await request(app).get('/api/v1/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
  test('Swagger tersedia di /api/docs', async () => {
    expect((await request(app).get('/api/docs/')).status).toBe(200);
  });
});
