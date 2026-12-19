// Mengisi DB dengan DATA CONTOH (berlabel). PERINGATAN: menghapus seluruh isi tabel aplikasi lebih dulu.
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { tx, close } = require('../src/db/pool');
const { migrate } = require('../src/db/migrate');
const DEFAULTS = require('../src/lib/defaultRules');
const { witaDate } = require('../src/lib/time');
const { generateDataset } = require('./data');

async function run() {
  if (!config.demoPassword || config.demoPassword.length < 8)
    throw new Error('DEMO_PASSWORD wajib diisi (min. 8 karakter) di .env.');
  if (config.isProd && process.env.SEED_CONFIRM !== 'yes')
    throw new Error('Di produksi, set SEED_CONFIRM=yes untuk mengonfirmasi data akan direset.');
  await migrate();
  const ds = generateDataset({ today: process.env.SEED_TODAY || witaDate() });
  const hash = await bcrypt.hash(config.demoPassword, 10);
  // Berurutan: satu koneksi transaksi tidak boleh menjalankan beberapa query sekaligus.
  const ins = async (c, table, rows) => {
    for (const r of rows) {
      const keys = Object.keys(r);
      await c.query(
        `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})`,
        keys.map((k) => (k === 'ai_reasons' ? JSON.stringify(r[k]) : r[k])),
      );
    }
  };
  await tx(async (c) => {
    await c.query(
      'TRUNCATE payroll_snapshots, day_overrides, rate_limits, audit_log, chat_messages, chat_sessions, attendance, requests, schedules, shifts, rules, users RESTART IDENTITY CASCADE',
    );
    await ins(
      c,
      'users',
      [ds.owner, ...ds.employees].map((u) => ({ ...u, password_hash: hash })),
    );
    await ins(c, 'shifts', ds.shifts);
    await ins(c, 'schedules', ds.schedules);
    await ins(c, 'attendance', ds.attendance);
    await ins(c, 'requests', ds.requests);
    await ins(
      c,
      'rules',
      Object.entries(DEFAULTS).map(([key, value]) => ({ key, value: JSON.stringify(value) })),
    );
  });
  console.log(
    `[seed] DATA CONTOH: ${ds.employees.length} karyawan, ${ds.schedules.length} jadwal, ${ds.attendance.length} presensi, ${ds.requests.length} pengajuan.`,
  );
  console.log(
    '[seed] Akun: owner, raka, sari, apridho, gibran, taroqi — kata sandi = DEMO_PASSWORD.',
  );
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(close);
