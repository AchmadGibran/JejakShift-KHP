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

describe('satu perangkat aktif per karyawan', () => {
  const setUser = (o) => {
    fake.reset();
    fake.db.users.u1 = { id: 'u1', role: 'employee', name: 'Raka', is_active: true, ...o };
    invalidateUser();
  };
  test('token dengan sid sesi aktif lolos', async () => {
    setUser({ session_id: 'sid-B' });
    expect((await run(signToken(fake.db.users.u1, 'sid-B'))).err).toBeFalsy();
  });
  test('login di perangkat lain -> token lama SESSION_REPLACED', async () => {
    setUser({ session_id: 'sid-B' });
    const { err } = await run(signToken(fake.db.users.u1, 'sid-A'));
    expect(err.code).toBe('SESSION_REPLACED');
    expect(err.status).toBe(401);
    expect(err.message).toMatch(/perangkat lain/);
  });
  test('akun lama tanpa session_id (sebelum fitur aktif) tetap diterima', async () => {
    setUser({ session_id: null });
    expect((await run(signToken(fake.db.users.u1))).err).toBeFalsy();
  });
  test('owner tidak dibatasi satu perangkat', async () => {
    fake.reset();
    fake.db.users.o1 = { id: 'o1', role: 'owner', name: 'Owner', is_active: true, session_id: 'x' };
    invalidateUser();
    expect((await run(signToken(fake.db.users.o1))).err).toBeFalsy();
  });
  test('keluar mencabut sesi di server: token yang sama tidak bisa dipakai lagi', async () => {
    const authService = require('../src/services/authService');
    setUser({ session_id: 'sid-A' });
    const tok = signToken(fake.db.users.u1, 'sid-A');
    await authService.logout(tok);
    invalidateUser();
    expect((await run(tok)).err.code).toBe('SESSION_REPLACED');
  });
});
