jest.mock('../src/db/pool', () => require('./helpers/fakeDb'));
const fake = require('./helpers/fakeDb');
const { authenticate, signToken, invalidateUser } = require('../src/middleware/auth');

const run = (token) => {
  const req = { headers: token ? { authorization: `Bearer ${token}` } : {} };
  return new Promise((res) => authenticate(req, {}, (err) => res({ err, req })));
};
const mkUser = (o = {}) => {
  fake.reset();
  fake.db.users.u1 = { id: 'u1', role: 'employee', name: 'Raka', is_active: true, ...o };
  invalidateUser();
  return signToken(fake.db.users.u1);
};

describe('authenticate', () => {
  test('akun aktif lolos; peran diambil dari DB', async () => {
    const { err, req } = await run(mkUser());
    expect(err).toBeFalsy();
    expect(req.user.role).toBe('employee');
  });
  test('tanpa token -> UNAUTHENTICATED', async () =>
    expect((await run(null)).err.code).toBe('UNAUTHENTICATED'));
  test('akun nonaktif ditolak walau token masih berlaku', async () => {
    const tok = mkUser({ is_active: false });
    const { err } = await run(tok);
    expect(err.code).toBe('UNAUTHENTICATED');
    expect(err.message).toMatch(/tidak aktif/);
  });
  test('dinonaktifkan di tengah sesi: efektif seketika setelah invalidateUser', async () => {
    const tok = mkUser();
    expect((await run(tok)).err).toBeFalsy();
    fake.db.users.u1.is_active = false;
    invalidateUser('u1');
    expect((await run(tok)).err.code).toBe('UNAUTHENTICATED');
  });
  test('pengguna tidak ditemukan -> UNAUTHENTICATED', async () => {
    const tok = mkUser();
    delete fake.db.users.u1;
    invalidateUser();
    expect((await run(tok)).err.code).toBe('UNAUTHENTICATED');
  });
});
