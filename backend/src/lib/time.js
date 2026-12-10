'use strict';

// Waktu disimpan UTC; logika kalender & tampilan memakai WITA (UTC+8, tanpa DST).
const WITA_MS = 8 * 3600 * 1000;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parts = (s) => s.split('-').map(Number);

const witaDate = (date = new Date()) => ymd(new Date(date.getTime() + WITA_MS));
const witaMonth = (date = new Date()) => witaDate(date).slice(0, 7);
const formatWitaTime = (date) => {
  const d = new Date(new Date(date).getTime() + WITA_MS);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
/** 170 -> "2 jam 50 menit", 60 -> "1 jam", 45 -> "45 menit" (lebih mudah dibaca daripada ratusan menit). */
const formatDuration = (minutes) => {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} menit`;
  return m ? `${h} jam ${m} menit` : `${h} jam`;
};
// "HH:MM[:SS]" -> menit sejak 00:00 ("24:00" = 1440)
const parseHM = (t) => {
  const [h, m] = String(t).split(':');
  return Number(h) * 60 + (Number(m) || 0);
};
const witaToUtc = (dateStr, minutes) => {
  const [y, m, d] = parts(dateStr);
  return new Date(Date.UTC(y, m - 1, d) + minutes * 60000 - WITA_MS);
};
const addDays = (dateStr, n) => {
  const [y, m, d] = parts(dateStr);
  return ymd(new Date(Date.UTC(y, m - 1, d + n)));
};
const isValidDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(new Date(`${s}T00:00:00Z`)) === s;
const isMonth = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const monthRange = (month) => {
  const [y, m] = parts(month);
  return { first: `${month}-01`, last: ymd(new Date(Date.UTC(y, m, 0))) };
};
const daysOfMonth = (month) => {
  const { first, last } = monthRange(month);
  const out = [];
  for (let d = first; d <= last; d = addDays(d, 1)) out.push(d);
  return out;
};
const addMonths = (month, n) => {
  const [y, m] = parts(month);
  return ymd(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
};
const weekday = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay(); // 0 = Minggu

// Batas shift pada tanggal kerja tertentu (UTC). Mendukung akhir "24:00" dan shift lewat tengah malam.
const shiftBounds = (workDate, shift) => {
  const startMin = parseHM(shift.start_time);
  let endMin = parseHM(shift.end_time);
  // Jam selesai <= jam mulai berarti shift berakhir keesokan harinya (mis. 23:00–07:00).
  if (endMin <= startMin) endMin += 1440;
  return { start: witaToUtc(workDate, startMin), end: witaToUtc(workDate, endMin) };
};

module.exports = {
  witaDate,
  witaMonth,
  formatWitaTime,
  formatDuration,
  parseHM,
  witaToUtc,
  addDays,
  isValidDate,
  isMonth,
  monthRange,
  daysOfMonth,
  addMonths,
  weekday,
  shiftBounds,
};
