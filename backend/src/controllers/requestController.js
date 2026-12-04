'use strict';

const { query, tx } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');
const payroll = require('../services/payrollService');

const MAX_SPAN_DAYS = 31;
const MAX_SICK_BACKDATE_DAYS = 7;

const toDto = (row) => ({
  id: row.id,
  userId: row.user_id,
  employeeName: row.employee_name,
  type: row.type,
  startDate: row.start_date,
  endDate: row.end_date,
  reason: row.reason,
  amount: row.amount,
  status: row.status,
  decidedAt: row.decided_at,
  decisionNote: row.decision_note,
  deductMonth: row.deduct_month,
  createdAt: row.created_at,
});

const fieldError = (field, message) => errors.validation(message, [{ field, message }]);

/** Memvalidasi aturan bisnis pengajuan izin/sakit; mengembalikan rentang tanggal final. */
async function validateLeaveRange(user, body, today) {
  const { type, startDate } = body;
  if (!startDate) throw fieldError('startDate', 'Tanggal mulai wajib diisi.');
  const endDate = body.endDate || startDate;
  if (endDate < startDate) {
    throw fieldError('endDate', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  }
  if (time.addDays(startDate, MAX_SPAN_DAYS) < endDate) {
    throw fieldError('endDate', `Rentang tanggal maksimal ${MAX_SPAN_DAYS} hari.`);
  }
  if (type === 'izin' && startDate < today) {
    throw fieldError('startDate', 'Izin harus diajukan untuk hari ini atau setelahnya.');
  }
  if (type === 'sakit' && startDate < time.addDays(today, -MAX_SICK_BACKDATE_DAYS)) {
    throw fieldError('startDate', `Sakit hanya bisa diajukan sampai ${MAX_SICK_BACKDATE_DAYS} hari ke belakang.`);
  }
  const overlap = await query(
    `SELECT 1 FROM requests
      WHERE user_id = $1 AND type IN ('izin', 'sakit') AND status IN ('pending', 'approved')
        AND start_date <= $3 AND end_date >= $2 LIMIT 1`,
    [user.id, startDate, endDate],
  );
  if (overlap.rowCount) {
    throw errors.conflict('OVERLAPPING_REQUEST', 'Sudah ada pengajuan izin/sakit pada tanggal tersebut.');
  }
  return { startDate, endDate };
}

const create = handler(async (req, res) => {
  const body = req.body;
  let range = { startDate: null, endDate: null };

  if (body.type === 'kasbon') {
    if (!body.amount) throw fieldError('amount', 'Nominal kasbon wajib diisi.');
    const lim = await payroll.kasbonAllowance(req.user.id, time.witaMonth());
    if (body.amount > lim.allowance) {
      throw fieldError('amount', lim.allowance <= 0
        ? 'Belum ada batas kasbon: batas dihitung dari gaji hari yang sudah kamu hadiri bulan ini.'
        : `Kasbon melebihi batas. Batas saat ini Rp${lim.allowance.toLocaleString('id-ID')} (${lim.presentDays} hari hadir × gaji harian, dikurangi kasbon aktif).`);
    }
  } else {
    range = await validateLeaveRange(req.user, body, time.witaDate());
  }

  const { rows } = await query(
    `INSERT INTO requests (user_id, type, start_date, end_date, reason, amount)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      req.user.id,
      body.type,
      range.startDate,
      range.endDate,
      body.reason,
      body.type === 'kasbon' ? body.amount : null,
    ],
  );
  ok(res, toDto(rows[0]), null, 201);
});

/** Batas kasbon yang berlaku bagi karyawan yang sedang masuk (ditampilkan di formulir pengajuan). */
const kasbonLimit = handler(async (req, res) => ok(res, await payroll.kasbonAllowance(req.user.id, time.witaMonth())));

const list = handler(async (req, res) => {
  const { status, type, month } = req.query;
  const userId = req.user.role === 'owner' ? null : req.user.id;
  const range = month ? time.monthRange(month) : { first: null, last: null };
  const { rows } = await query(
    `SELECT r.*, u.name AS employee_name FROM requests r JOIN users u ON u.id = r.user_id
      WHERE ($1::uuid IS NULL OR r.user_id = $1)
        AND ($2::text IS NULL OR r.status = $2)
        AND ($3::text IS NULL OR r.type = $3)
        AND ($4::date IS NULL OR (r.created_at AT TIME ZONE 'Asia/Makassar')::date BETWEEN $4 AND $5)
      ORDER BY (r.status = 'pending') DESC, r.created_at DESC`,
    [userId, status || null, type || null, range.first, range.last],
  );
  ok(res, rows.map(toDto), { count: rows.length });
});

const decide = handler(async (req, res) => {
  const { decision, note, deductMonth } = req.body;
  const updated = await tx(async (client) => {
    const { rows } = await client.query('SELECT * FROM requests WHERE id = $1 FOR UPDATE', [
      req.params.id,
    ]);
    const request = rows[0];
    if (!request) throw errors.notFound('Pengajuan tidak ditemukan.');
    if (request.status !== 'pending') {
      throw errors.conflict('ALREADY_DECIDED', 'Pengajuan ini sudah diputuskan atau dibatalkan.');
    }

    const isKasbonApproval = request.type === 'kasbon' && decision === 'approved';
    const month = isKasbonApproval ? deductMonth || time.witaMonth() : null;
    if (month) {
      const locked = await client.query('SELECT 1 FROM payroll_snapshots WHERE month = $1 LIMIT 1', [month]);
      if (locked.rowCount) {
        throw errors.conflict(
          'MONTH_LOCKED',
          `Gaji bulan ${month} sudah dikunci. Pilih bulan lain atau buka kunci dulu.`,
        );
      }
    }

    const result = await client.query(
      `UPDATE requests SET status = $2, decided_by = $3, decided_at = now(),
              decision_note = $4, deduct_month = $5
        WHERE id = $1 RETURNING *`,
      [request.id, decision, req.user.id, note || null, month],
    );
    await logAudit(client, req.user.id, `request_${decision}`, 'request', request.id, {
      type: request.type,
      deductMonth: month,
    });
    return result.rows[0];
  });
  ok(res, toDto(updated));
});

const cancel = handler(async (req, res) => {
  const { rows } = await query(
    `UPDATE requests SET status = 'cancelled'
      WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING *`,
    [req.params.id, req.user.id],
  );
  if (!rows[0]) {
    throw errors.conflict(
      'ALREADY_DECIDED',
      'Hanya pengajuan milikmu yang masih menunggu yang bisa dibatalkan.',
    );
  }
  ok(res, toDto(rows[0]));
});

module.exports = { create, list, kasbonLimit, decide, cancel };
