const { query, tx } = require('../db/pool');
const { getRules } = require('./rulesService');
const { calculatePayroll } = require('./payrollEngine');
const { monthRange, witaDate } = require('../lib/time');
const { logAudit } = require('../lib/audit');

/** Menghitung gaji langsung (live) bulan `month`. Tanpa employeeId: karyawan aktif + yang punya presensi pada bulan itu. */
async function computeMonth(month, employeeId = null) {
  const { first, last } = monthRange(month);
  const rules = await getRules();
  const today = witaDate();
  const { rows: users } = employeeId
    ? await query("SELECT u.id, u.name, u.username, u.daily_wage FROM users u WHERE u.role='employee' AND u.id = ANY($1) ORDER BY u.name", [[employeeId]])
    : await query(
      `SELECT u.id, u.name, u.username, u.daily_wage FROM users u WHERE u.role='employee' AND
         (u.is_active OR EXISTS (SELECT 1 FROM attendance a WHERE a.user_id=u.id AND a.work_date BETWEEN $1 AND $2)) ORDER BY u.name`, [first, last]);
  if (!users.length) return [];
  const uid = users.map((u) => u.id);
  const [sch, att, req, kas, ovr] = await Promise.all([
    query('SELECT user_id, work_date FROM schedules WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3', [uid, first, last]),
    query('SELECT user_id, work_date, late_minutes, owner_review FROM attendance WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3', [uid, first, last]),
    query(`SELECT user_id, type, status, start_date, end_date FROM requests
            WHERE user_id = ANY($1) AND type IN ('izin','sakit') AND status IN ('approved','rejected','pending')
              AND start_date <= $3 AND end_date >= $2`, [uid, first, last]),
    query(`SELECT user_id, amount, reason, COALESCE(decided_at, created_at) AS at FROM requests WHERE user_id = ANY($1) AND type='kasbon' AND status='approved' AND deduct_month=$2 ORDER BY at`, [uid, month]),
    query('SELECT user_id, work_date, status FROM day_overrides WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3', [uid, first, last]),
  ]);
  const by = (rows, id) => rows.filter((r) => r.user_id === id);
  return users.map((u) => ({
    employee: { id: u.id, name: u.name, username: u.username },
    ...calculatePayroll({
      month, today, dailyWage: u.daily_wage,
      scheduledDates: by(sch.rows, u.id).map((r) => r.work_date),
      attendance: by(att.rows, u.id).map((r) => ({ workDate: r.work_date, lateMinutes: r.late_minutes, invalid: r.owner_review === 'invalid' })),
      requests: by(req.rows, u.id).map((r) => ({ type: r.type, status: r.status, startDate: r.start_date, endDate: r.end_date })),
      overrides: by(ovr.rows, u.id).map((r) => ({ date: r.work_date, status: r.status })),
      kasbon: by(kas.rows, u.id).map((r) => ({ amount: r.amount, reason: r.reason, date: new Date(r.at).toISOString().slice(0, 10) })),
    }, rules),
  }));
}

const isMonthLocked = async (month) => (await query('SELECT 1 FROM payroll_snapshots WHERE month=$1 LIMIT 1', [month])).rowCount > 0;

/** Bulan terkunci -> dari snapshot (angka tidak berubah walau aturan/jadwal diubah); selain itu dihitung langsung. */
async function getMonth(month, employeeId = null) {
  const { rows } = await query(
    `SELECT user_id, data, finalized_at FROM payroll_snapshots WHERE month=$1${employeeId ? ' AND user_id=$2' : ''}`,
    employeeId ? [month, employeeId] : [month]);
  if (rows.length) {
    return rows.map((r) => ({ ...r.data, finalized: true, finalizedAt: r.finalized_at }))
      .sort((a, b) => a.employee.name.localeCompare(b.employee.name));
  }
  if (employeeId && (await isMonthLocked(month))) {
    return [{ employee: { id: employeeId }, ...calculatePayroll({ month, today: witaDate(), dailyWage: 0 }), finalized: true }];
  }
  if (!employeeId && (await isMonthLocked(month))) return [];
  return (await computeMonth(month, employeeId)).map((r) => ({ ...r, finalized: false }));
}

async function finalizeMonth(month, userId) {
  const rows = await computeMonth(month);
  await tx(async (c) => {
    await c.query('DELETE FROM payroll_snapshots WHERE month=$1', [month]);
    for (const r of rows) {
      await c.query('INSERT INTO payroll_snapshots (month, user_id, data, finalized_by) VALUES ($1,$2,$3,$4)', [month, r.employee.id, JSON.stringify(r), userId]);
    }
    await logAudit(c, userId, 'finalize_payroll', 'payroll', month, { count: rows.length });
  });
  return rows.length;
}

async function reopenMonth(month, userId) {
  const r = await query('DELETE FROM payroll_snapshots WHERE month=$1', [month]);
  await logAudit(null, userId, 'reopen_payroll', 'payroll', month);
  return r.rowCount;
}

/**
 * Batas kasbon karyawan = (hari hadir + terlambat bulan berjalan sampai hari ini) × gaji harian,
 * dikurangi kasbon yang masih menunggu atau sudah disetujui untuk dipotong bulan itu.
 */
async function kasbonAllowance(userId, month) {
  const [row] = await computeMonth(month, userId);
  const presentDays = row ? row.summary.present + row.summary.late : 0;
  const dailyWage = row ? row.dailyWage : 0;
  const earned = presentDays * dailyWage;
  const { rows: [c] } = await query(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total FROM requests
      WHERE user_id = $1 AND type = 'kasbon' AND (status = 'pending' OR (status = 'approved' AND deduct_month = $2))`,
    [userId, month]);
  const committed = Number(c.total);
  return { month, presentDays, dailyWage, earned, committed, allowance: Math.max(0, earned - committed) };
}

module.exports = { kasbonAllowance, computeMonth, getMonth, finalizeMonth, reopenMonth, isMonthLocked };
