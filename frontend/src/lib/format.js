const TZ = 'Asia/Makassar';
export const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const rupiah = (n) =>
  n === null || n === undefined
    ? '—'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(n);

export const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** 'YYYY-MM-DD' -> 'Senin, 1 Des 2026' (tanpa konversi zona waktu) */
export const dateLabel = (ymd, withDay = true) => {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  const dow = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${withDay ? `${dow}, ` : ''}${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
};

export const dayNumber = (ymd) => Number(ymd.slice(8));
export const weekdayShort = (ymd) => DAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()].slice(0, 3);

const hm = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const hms = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});
const ymdFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const timeWita = (iso) => (iso ? hm.format(new Date(iso)) : '—');
export const clockWita = (d = new Date()) => hms.format(d);
export const todayWita = (d = new Date()) => ymdFmt.format(d);
export const currentMonth = (d = new Date()) => todayWita(d).slice(0, 7);

export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const REQUEST_TYPE = { izin: 'Izin', sakit: 'Sakit', kasbon: 'Kasbon' };
export const REQUEST_STATUS = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};
/** Status hari pada rincian gaji: [label, nada lencana]. */
export const DAY_STATUS_UI = {
  hadir: ['Hadir', 'success'],
  terlambat: ['Terlambat', 'warn'],
  izin: ['Izin', 'info'],
  sakit: ['Sakit', 'info'],
  izin_ditolak: ['Izin ditolak', 'danger'],
  alpa: ['Alpa', 'danger'],
  menunggu_keputusan: ['Menunggu keputusan', 'warn'],
  belum_berlangsung: ['Belum berlangsung', 'neutral'],
  libur: ['Libur', 'neutral'],
  terjadwal: ['Terjadwal', 'neutral'],
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

export const DAY_STATUS = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  izin_ditolak: 'Izin ditolak',
  alpa: 'Alpa',
  menunggu_keputusan: 'Menunggu keputusan',
  belum_berlangsung: 'Belum berlangsung',
};
export const AI_REASON = {
  LOW_ACCURACY: 'Akurasi lokasi tidak wajar',
  IMPOSSIBLE_SPEED: 'Perpindahan lokasi terlalu cepat',
  UNUSUAL_TIME: 'Waktu presensi jauh dari jadwal',
  OUTSIDE_GEOFENCE: 'Di luar area kedai',
};
