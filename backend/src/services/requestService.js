'use strict';

const { query, tx } = require('../db/pool');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');
const payroll = require('./payrollService');

const MAX_SPAN_DAYS = 31;
const MAX_SICK_BACKDATE_DAYS = 7;

const toRequestDto = (row) => ({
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

/** Bulan-bulan (YYYY-MM) yang dicakup rentang tanggal. */
function monthsBetween(startDate, endDate) {
  const months = [];
  for (
    let month = startDate.slice(0, 7);
    month <= endDate.slice(0, 7);
    month = time.addMonths(month, 1)
  ) {
    months.push(month);
  }
  return months;
}

/** Izin/sakit pada bulan yang gajinya sudah dikunci tidak bisa diajukan atau diputuskan lagi. */
async function assertRangeOpen(startDate, endDate, action) {
  for (const month of monthsBetween(startDate, endDate))
    await payroll.assertMonthOpen(month, action);
}

/** Aturan bisnis pengajuan izin/sakit; mengembalikan rentang tanggal final. */
async function validateLeaveRange(user, body, today) {
  const { type, startDate } = body;
  if (!startDate) throw fieldError('startDate', 'Tanggal mulai wajib diisi.');
  const endDate = body.endDate || startDate;
  if (endDate < startDate)
    throw fieldError('endDate', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  if (time.addDays(startDate, MAX_SPAN_DAYS) < endDate) {
    throw fieldError('endDate', `Rentang tanggal maksimal ${MAX_SPAN_DAYS} hari.`);
  }
  if (type === 'izin' && startDate < today) {
    throw fieldError('startDate', 'Izin harus diajukan untuk hari ini atau setelahnya.');
  }
  if (type === 'sakit' && startDate < time.addDays(today, -MAX_SICK_BACKDATE_DAYS)) {
    throw fieldError(
      'startDate',
      `Sakit hanya bisa diajukan sampai ${MAX_SICK_BACKDATE_DAYS} hari ke belakang.`,
    );
  }
  await assertRangeOpen(startDate, endDate, 'mengajukan izin/sakit pada tanggal itu');

  const overlap = await query(
    `SELECT 1 FROM requests
      WHERE user_id = $1 AND type IN ('izin', 'sakit') AND status IN ('pending', 'approved')
        AND start_date <= $3 AND end_date >= $2 LIMIT 1`,
    [user.id, startDate, endDate],
  );
  if (overlap.rowCount) {
    throw errors.conflict(
      'OVERLAPPING_REQUEST',
      'Sudah ada pengajuan izin/sakit pada tanggal tersebut.',
    );
  }
  return { startDate, endDate };
}

const insertRequest = (db, userId, body, range) =>
  db.query(
    `INSERT INTO requests (user_id, type, start_date, end_date, reason, amount)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      userId,
      body.type,
      range.startDate,
      range.endDate,
      body.reason,
      body.type === 'kasbon' ? body.amount : null,
    ],
  );

async function create(user, body) {
  if (body.type !== 'kasbon') {
    // Kunci per karyawan: dua pengajuan yang dikirim bersamaan tidak bisa lolos cek tumpang tindih.
    return tx(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`leave:${user.id}`]);
      const range = await validateLeaveRange(user, body, time.witaDate());
      const { rows } = await insertRequest(client, user.id, body, range);
      return toRequestDto(rows[0]);
    });
  }

  if (!body.amount) throw fieldError('amount', 'Nominal kasbon wajib diisi.');
  // Kunci per karyawan: dua pengajuan kasbon yang dikirim bersamaan tidak bisa sama-sama lolos batas.
  return tx(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`kasbon:${user.id}`]);
    const limit = await payroll.kasbonAllowance(user.id, time.witaMonth());
    if (body.amount > limit.allowance) {
      throw fieldError(
        'amount',
        limit.allowance <= 0
          ? 'Batas kasbonmu saat ini Rp0. Batas dihitung dari gaji hari yang sudah kamu hadiri bulan ini.'
          : `Melebihi batas kasbon. Batasmu saat ini Rp${limit.allowance.toLocaleString('id-ID')}.`,
      );
    }
    const { rows } = await insertRequest(client, user.id, body, { startDate: null, endDate: null });
    return toRequestDto(rows[0]);
  });
}

async function list(user, { status, type, month } = {}) {
  const userId = user.role === 'owner' ? null : user.id;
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
  return rows.map(toRequestDto);
}

/** Keputusan owner. Kasbon disetujui dipotong pada `deductMonth` (bawaan: bulan berjalan). */
async function decide(owner, id, { decision, note, deductMonth }) {
  return tx(async (client) => {
    const {
      rows: [request],
    } = await client.query('SELECT * FROM requests WHERE id = $1 FOR UPDATE', [id]);
    if (!request) throw errors.notFound('Pengajuan tidak ditemukan.');
    if (request.status !== 'pending') {
      throw errors.conflict('ALREADY_DECIDED', 'Pengajuan ini sudah diputuskan atau dibatalkan.');
    }

    let month = null;
    if (request.type === 'kasbon') {
      if (decision === 'approved') {
        month = deductMonth || time.witaMonth();
        await payroll.assertMonthOpen(
          month,
          'memotong kasbon ke bulan itu (atau pilih bulan lain)',
        );
      }
    } else {
      // Keputusan izin/sakit mengubah gaji; tidak boleh menyentuh bulan yang sudah dikunci.
      await assertRangeOpen(request.start_date, request.end_date, 'memutuskan pengajuan ini');
    }

    const { rows } = await client.query(
      `UPDATE requests SET status = $2, decided_by = $3, decided_at = now(), decision_note = $4, deduct_month = $5
        WHERE id = $1 RETURNING *`,
      [request.id, decision, owner.id, note || null, month],
    );
    await logAudit(client, owner.id, `request_${decision}`, 'request', request.id, {
      type: request.type,
      deductMonth: month,
    });
    return toRequestDto(rows[0]);
  });
}

async function cancel(user, id) {
  const { rows } = await query(
    `UPDATE requests SET status = 'cancelled'
      WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING *`,
    [id, user.id],
  );
  if (!rows[0]) {
    throw errors.conflict(
      'ALREADY_DECIDED',
      'Hanya pengajuan milikmu yang masih menunggu yang bisa dibatalkan.',
    );
  }
  return toRequestDto(rows[0]);
}

const kasbonLimit = (user) => payroll.kasbonAllowance(user.id, time.witaMonth());

module.exports = { create, list, decide, cancel, kasbonLimit, monthsBetween };
