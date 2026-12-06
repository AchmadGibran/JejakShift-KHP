'use strict';

const { query, tx } = require('../db/pool');
const errors = require('../lib/errors');
const time = require('../lib/time');
const { logAudit } = require('../lib/audit');
const payroll = require('./payrollService');
const { upsertManualAttendance } = require('./attendanceService');

const hm = (value) => String(value).slice(0, 5);

/** Rincian satu bulan untuk satu karyawan: jadwal, presensi, penetapan owner, dan hitungan gaji harian. */
async function monthDetail(employeeId, month = time.witaMonth()) {
  const {
    rows: [employee],
  } = await query(
    "SELECT id, name, username, daily_wage, is_active FROM users WHERE id = $1 AND role = 'employee'",
    [employeeId],
  );
  if (!employee) throw errors.notFound('Karyawan tidak ditemukan.');

  const { first, last } = time.monthRange(month);
  const [[payrollRow], attendance, schedule, overrides, locked] = await Promise.all([
    payroll.getMonth(month, employeeId),
    query(
      `SELECT id, work_date, check_in_at, check_out_at, late_minutes, source, is_suspicious, owner_review, review_note
         FROM attendance WHERE user_id = $1 AND work_date BETWEEN $2 AND $3`,
      [employeeId, first, last],
    ),
    query(
      `SELECT s.work_date, s.shift_id, sh.name, sh.start_time, sh.end_time
         FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
        WHERE s.user_id = $1 AND s.work_date BETWEEN $2 AND $3`,
      [employeeId, first, last],
    ),
    query(
      'SELECT work_date, status, note FROM day_overrides WHERE user_id = $1 AND work_date BETWEEN $2 AND $3',
      [employeeId, first, last],
    ),
    payroll.isMonthLocked(month),
  ]);

  return {
    employee: {
      id: employee.id,
      name: employee.name,
      username: employee.username,
      dailyWage: employee.daily_wage,
      isActive: employee.is_active,
    },
    month,
    today: time.witaDate(),
    locked,
    payroll: payrollRow,
    schedule: schedule.rows.map((row) => ({
      date: row.work_date,
      shiftId: row.shift_id,
      shiftName: row.name,
      startTime: hm(row.start_time),
      endTime: hm(row.end_time),
    })),
    attendance: attendance.rows.map((row) => ({
      id: row.id,
      date: row.work_date,
      checkInAt: row.check_in_at,
      checkOutAt: row.check_out_at,
      lateMinutes: row.late_minutes,
      source: row.source,
      isSuspicious: row.is_suspicious,
      ownerReview: row.owner_review,
      reviewNote: row.review_note,
    })),
    overrides: overrides.rows.map((row) => ({
      date: row.work_date,
      status: row.status,
      note: row.note,
    })),
  };
}

/**
 * Penetapan status satu hari oleh owner (halaman Detail karyawan).
 * - hadir: membuat/mengoreksi presensi manual (jam masuk wajib; keterlambatan dihitung otomatis).
 * - izin/sakit/alpa: presensi hari itu dihapus, status disimpan di day_overrides dan mengalahkan pengajuan.
 * - libur: jadwal, presensi, dan penetapan hari itu dihapus (tidak dihitung hari kerja).
 * Hanya tanggal sampai hari ini; bulan yang sudah dikunci tidak bisa diubah.
 */
async function setDay(owner, userId, date, body, now = new Date()) {
  if (date > time.witaDate(now)) {
    throw errors.unprocessable(
      'DATE_LOCKED',
      'Tanggal ini belum berlangsung, jadi belum bisa diubah.',
    );
  }
  await payroll.assertMonthOpen(date.slice(0, 7), 'mengubah status hari');

  return tx(async (client) => {
    const employee = await client.query("SELECT id FROM users WHERE id=$1 AND role='employee'", [
      userId,
    ]);
    if (!employee.rows[0]) throw errors.notFound('Karyawan tidak ditemukan.');

    const previous =
      (
        await client.query(
          'SELECT check_in_at, check_out_at, late_minutes FROM attendance WHERE user_id = $1 AND work_date = $2',
          [userId, date],
        )
      ).rows[0] || null;
    const audit = (extra) =>
      logAudit(client, owner.id, 'set_day', 'day', `${userId}:${date}`, {
        status: body.status,
        note: body.note,
        previous,
        ...extra,
      });
    const removeAttendance = () =>
      client.query('DELETE FROM attendance WHERE user_id = $1 AND work_date = $2', [userId, date]);
    const removeOverride = () =>
      client.query('DELETE FROM day_overrides WHERE user_id = $1 AND work_date = $2', [
        userId,
        date,
      ]);

    if (body.status === 'libur') {
      await removeAttendance();
      await removeOverride();
      await client.query('DELETE FROM schedules WHERE user_id = $1 AND work_date = $2', [
        userId,
        date,
      ]);
      await audit();
      return { status: 'libur' };
    }

    let shift = (
      await client.query(
        'SELECT sh.* FROM schedules s JOIN shifts sh ON sh.id = s.shift_id WHERE s.user_id = $1 AND s.work_date = $2',
        [userId, date],
      )
    ).rows[0];
    if (!shift) {
      if (!body.shiftId) {
        throw errors.unprocessable(
          'NO_SCHEDULE',
          'Hari ini libur (tanpa jadwal). Pilih shift untuk menjadwalkannya.',
        );
      }
      shift = (
        await client.query('SELECT * FROM shifts WHERE id = $1 AND is_active', [body.shiftId])
      ).rows[0];
      if (!shift) {
        throw errors.validation('Shift tidak ditemukan atau sudah nonaktif.', [
          { field: 'shiftId', message: 'Shift tidak ditemukan atau sudah nonaktif.' },
        ]);
      }
      await client.query(
        'INSERT INTO schedules (user_id, work_date, shift_id) VALUES ($1, $2, $3)',
        [userId, date, shift.id],
      );
    }

    if (body.status === 'hadir') {
      await removeOverride();
      const row = await upsertManualAttendance(client, owner, {
        userId,
        date,
        shift,
        checkInTime: body.checkInTime,
        checkOutTime: body.checkOutTime,
        note: body.note,
      });
      await audit({ checkInTime: body.checkInTime, checkOutTime: body.checkOutTime || null });
      return { status: 'hadir', lateMinutes: row.late_minutes };
    }

    await removeAttendance();
    await client.query(
      `INSERT INTO day_overrides (user_id, work_date, status, note, set_by) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, work_date) DO UPDATE
         SET status = EXCLUDED.status, note = EXCLUDED.note, set_by = EXCLUDED.set_by, set_at = now()`,
      [userId, date, body.status, body.note, owner.id],
    );
    await audit();
    return { status: body.status };
  });
}

module.exports = { monthDetail, setDay };
