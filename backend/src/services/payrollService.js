'use strict';

const { query, tx } = require('../db/pool');
const { getRules } = require('./rulesService');
const { calculatePayroll } = require('./payrollEngine');
const errors = require('../lib/errors');
const { monthRange, witaDate, witaMonth } = require('../lib/time');
const { logAudit } = require('../lib/audit');

const byUser = (rows, userId) => rows.filter((row) => row.user_id === userId);

/** Menghitung gaji langsung (live) bulan `month`. Tanpa employeeId: karyawan aktif + yang punya presensi bulan itu. */
async function computeMonth(month, employeeId = null) {
  const { first, last } = monthRange(month);
  const rules = await getRules();
  const today = witaDate();

  const { rows: users } = employeeId
    ? await query(
        "SELECT u.id, u.name, u.username, u.daily_wage FROM users u WHERE u.role='employee' AND u.id = ANY($1) ORDER BY u.name",
        [[employeeId]],
      )
    : await query(
        `SELECT u.id, u.name, u.username, u.daily_wage FROM users u
          WHERE u.role = 'employee'
            AND (u.is_active OR EXISTS (SELECT 1 FROM attendance a WHERE a.user_id = u.id AND a.work_date BETWEEN $1 AND $2))
          ORDER BY u.name`,
        [first, last],
      );
  if (!users.length) return [];

  const ids = users.map((user) => user.id);
  const [schedules, attendance, leaves, kasbon, overrides] = await Promise.all([
    query(
      'SELECT user_id, work_date FROM schedules WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3',
      [ids, first, last],
    ),
    query(
      'SELECT user_id, work_date, late_minutes, owner_review FROM attendance WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3',
      [ids, first, last],
    ),
    query(
      `SELECT user_id, type, status, start_date, end_date FROM requests
        WHERE user_id = ANY($1) AND type IN ('izin', 'sakit') AND status IN ('approved', 'rejected', 'pending')
          AND start_date <= $3 AND end_date >= $2`,
      [ids, first, last],
    ),
    query(
      `SELECT user_id, amount, reason, COALESCE(decided_at, created_at) AS at FROM requests
        WHERE user_id = ANY($1) AND type = 'kasbon' AND status = 'approved' AND deduct_month = $2
        ORDER BY at`,
      [ids, month],
    ),
    query(
      'SELECT user_id, work_date, status FROM day_overrides WHERE user_id = ANY($1) AND work_date BETWEEN $2 AND $3',
      [ids, first, last],
    ),
  ]);

  return users.map((user) => ({
    employee: { id: user.id, name: user.name, username: user.username },
    ...calculatePayroll(
      {
        month,
        today,
        dailyWage: user.daily_wage,
        scheduledDates: byUser(schedules.rows, user.id).map((row) => row.work_date),
        attendance: byUser(attendance.rows, user.id).map((row) => ({
          workDate: row.work_date,
          lateMinutes: row.late_minutes,
          invalid: row.owner_review === 'invalid',
        })),
        requests: byUser(leaves.rows, user.id).map((row) => ({
          type: row.type,
          status: row.status,
          startDate: row.start_date,
          endDate: row.end_date,
        })),
        overrides: byUser(overrides.rows, user.id).map((row) => ({
          date: row.work_date,
          status: row.status,
        })),
        kasbon: byUser(kasbon.rows, user.id).map((row) => ({
          amount: row.amount,
          reason: row.reason,
          date: witaDate(new Date(row.at)),
        })),
      },
      rules,
    ),
  }));
}

const isMonthLocked = async (month) =>
  (await query('SELECT 1 FROM payroll_snapshots WHERE month = $1 LIMIT 1', [month])).rowCount > 0;

/** Melempar MONTH_LOCKED bila gaji bulan `month` sudah dikunci. `action` melengkapi pesan galat. */
async function assertMonthOpen(month, action = 'mengubah data') {
  if (await isMonthLocked(month)) {
    throw errors.conflict(
      'MONTH_LOCKED',
      `Gaji bulan ${month} sudah dikunci. Buka kunci di menu Gaji dulu untuk ${action}.`,
    );
  }
}

/** Bulan terkunci -> dari snapshot (angka tidak berubah walau aturan/jadwal diubah); selain itu dihitung langsung. */
async function getMonth(month, employeeId = null) {
  const { rows } = await query(
    `SELECT user_id, data, finalized_at FROM payroll_snapshots WHERE month = $1${employeeId ? ' AND user_id = $2' : ''}`,
    employeeId ? [month, employeeId] : [month],
  );
  if (rows.length) {
    return rows
      .map((row) => ({ ...row.data, finalized: true, finalizedAt: row.finalized_at }))
      .sort((a, b) => a.employee.name.localeCompare(b.employee.name));
  }
  if (await isMonthLocked(month)) {
    // Bulan terkunci tetapi karyawan ini tidak ada di snapshot (mis. dibuat setelah dikunci).
    return employeeId
      ? [
          {
            employee: { id: employeeId },
            ...calculatePayroll({ month, today: witaDate(), dailyWage: 0 }),
            finalized: true,
          },
        ]
      : [];
  }
  return (await computeMonth(month, employeeId)).map((row) => ({ ...row, finalized: false }));
}

/** Gaji hanya bisa dikunci setelah bulannya berakhir, agar presensi hari terakhir tidak tertinggal. */
function assertMonthEnded(month) {
  if (month >= witaMonth()) {
    const message = 'Gaji hanya bisa dikunci setelah bulannya berakhir.';
    throw errors.validation(message, [{ field: 'month', message }]);
  }
}

async function finalizeMonth(month, userId) {
  assertMonthEnded(month);
  const rows = await computeMonth(month);
  await tx(async (client) => {
    await client.query('DELETE FROM payroll_snapshots WHERE month = $1', [month]);
    for (const row of rows) {
      await client.query(
        'INSERT INTO payroll_snapshots (month, user_id, data, finalized_by) VALUES ($1, $2, $3, $4)',
        [month, row.employee.id, JSON.stringify(row), userId],
      );
    }
    await logAudit(client, userId, 'finalize_payroll', 'payroll', month, { count: rows.length });
  });
  return rows.length;
}

async function reopenMonth(month, userId) {
  const result = await query('DELETE FROM payroll_snapshots WHERE month = $1', [month]);
  await logAudit(null, userId, 'reopen_payroll', 'payroll', month);
  return result.rowCount;
}

/**
 * Batas kasbon = (hari hadir + terlambat bulan berjalan sampai hari ini) × gaji harian,
 * dikurangi kasbon yang masih menunggu atau sudah disetujui untuk dipotong bulan itu.
 */
async function kasbonAllowance(userId, month) {
  const [row] = await computeMonth(month, userId);
  const presentDays = row ? row.summary.present + row.summary.late : 0;
  const dailyWage = row ? row.dailyWage : 0;
  const earned = presentDays * dailyWage;
  const {
    rows: [committedRow],
  } = await query(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total FROM requests
      WHERE user_id = $1 AND type = 'kasbon' AND (status = 'pending' OR (status = 'approved' AND deduct_month = $2))`,
    [userId, month],
  );
  const committed = Number(committedRow.total);
  return {
    month,
    presentDays,
    dailyWage,
    earned,
    committed,
    allowance: Math.max(0, earned - committed),
  };
}

module.exports = {
  computeMonth,
  getMonth,
  finalizeMonth,
  reopenMonth,
  isMonthLocked,
  assertMonthOpen,
  kasbonAllowance,
};
