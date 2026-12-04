'use strict';

const { tx } = require('../db/pool');
const E = require('../lib/errors');
const T = require('../lib/time');
const { logAudit } = require('../lib/audit');
const { isMonthLocked } = require('./payrollService');

/**
 * Penetapan status satu hari oleh owner (halaman Detail karyawan).
 * hadir  : membuat/mengoreksi presensi manual (jam masuk wajib; terlambat dihitung otomatis dari jam masuk).
 * izin/sakit/alpa : presensi hari itu dihapus, status disimpan di day_overrides dan mengalahkan pengajuan.
 * libur  : jadwal, presensi, dan penetapan hari itu dihapus.
 * Hanya tanggal sampai hari ini; bulan yang sudah dikunci tidak bisa diubah.
 */
async function setDay(owner, userId, date, b, now = new Date()) {
  if (date > T.witaDate(now)) throw E.unprocessable('DATE_LOCKED', 'Tanggal ini belum berlangsung, jadi belum bisa diubah.');
  if (await isMonthLocked(date.slice(0, 7))) throw E.conflict('MONTH_LOCKED', 'Gaji bulan ini sudah dikunci. Buka kunci dulu untuk mengubah data.');

  return tx(async (c) => {
    const q = (sql, p) => c.query(sql, p);
    const emp = await q("SELECT id FROM users WHERE id=$1 AND role='employee'", [userId]);
    if (!emp.rows[0]) throw E.notFound('Karyawan tidak ditemukan.');
    const prev = (await q('SELECT check_in_at, check_out_at, late_minutes FROM attendance WHERE user_id=$1 AND work_date=$2', [userId, date])).rows[0] || null;
    const audit = (extra) => logAudit(c, owner.id, 'set_day', 'day', `${userId}:${date}`, { status: b.status, note: b.note, previous: prev, ...extra });

    if (b.status === 'libur') {
      await q('DELETE FROM attendance WHERE user_id=$1 AND work_date=$2', [userId, date]);
      await q('DELETE FROM day_overrides WHERE user_id=$1 AND work_date=$2', [userId, date]);
      await q('DELETE FROM schedules WHERE user_id=$1 AND work_date=$2', [userId, date]);
      await audit();
      return { status: 'libur' };
    }

    let shift = (await q('SELECT sh.* FROM schedules s JOIN shifts sh ON sh.id=s.shift_id WHERE s.user_id=$1 AND s.work_date=$2', [userId, date])).rows[0];
    if (!shift) {
      if (!b.shiftId) throw E.unprocessable('NO_SCHEDULE', 'Hari ini libur (tanpa jadwal). Pilih shift untuk menjadwalkannya.');
      shift = (await q('SELECT * FROM shifts WHERE id=$1 AND is_active', [b.shiftId])).rows[0];
      if (!shift) throw E.validation('Shift tidak ditemukan atau sudah nonaktif.', [{ field: 'shiftId', message: 'Shift tidak ditemukan atau sudah nonaktif.' }]);
      await q('INSERT INTO schedules (user_id, work_date, shift_id) VALUES ($1,$2,$3)', [userId, date, shift.id]);
    }

    if (b.status === 'hadir') {
      const inMin = T.parseHM(b.checkInTime);
      const inAt = T.witaToUtc(date, inMin);
      let outAt = null;
      if (b.checkOutTime) {
        let m = T.parseHM(b.checkOutTime);
        if (m <= inMin) m += 1440; // keluar melewati tengah malam
        outAt = T.witaToUtc(date, m);
      }
      const late = Math.max(0, Math.floor((inAt - T.shiftBounds(date, shift).start) / 60000));
      await q('DELETE FROM day_overrides WHERE user_id=$1 AND work_date=$2', [userId, date]);
      await q(
        `INSERT INTO attendance (user_id, work_date, shift_id, check_in_at, check_out_at, late_minutes, ai_status, is_suspicious, ai_reasons,
                                 owner_review, review_note, source, corrected_by, user_agent)
         VALUES ($1,$2,$3,$4,$5,$6,'ok',false,'[]'::jsonb,'valid',$7,'manual',$8,'Koreksi owner')
         ON CONFLICT (user_id, work_date) DO UPDATE SET shift_id=EXCLUDED.shift_id, check_in_at=EXCLUDED.check_in_at,
           check_out_at=EXCLUDED.check_out_at, late_minutes=EXCLUDED.late_minutes, ai_status='ok', is_suspicious=false, ai_score=NULL,
           ai_reasons='[]'::jsonb, owner_review='valid', review_note=EXCLUDED.review_note, source='manual', corrected_by=EXCLUDED.corrected_by`,
        [userId, date, shift.id, inAt, outAt, late, b.note, owner.id]);
      await audit({ checkInTime: b.checkInTime, checkOutTime: b.checkOutTime || null });
      return { status: 'hadir', lateMinutes: late };
    }

    await q('DELETE FROM attendance WHERE user_id=$1 AND work_date=$2', [userId, date]);
    await q(
      `INSERT INTO day_overrides (user_id, work_date, status, note, set_by) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id, work_date) DO UPDATE SET status=EXCLUDED.status, note=EXCLUDED.note, set_by=EXCLUDED.set_by, set_at=now()`,
      [userId, date, b.status, b.note, owner.id]);
    await audit();
    return { status: b.status };
  });
}

module.exports = { setDay };
