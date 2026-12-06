import { cx } from './ui';

const toMin = (hm) => {
  const [h, m] = String(hm).slice(0, 5).split(':').map(Number);
  return h * 60 + m;
};
/** 'HH:MM' atau 'HH:MM:SS' menjadi menit sejak tengah malam; selain itu null. */
export const clockToMin = (s) => (typeof s === 'string' && s.includes(':') ? toMin(s) : null);

/**
 * Penggaris shift: unsur khas aplikasi. Menampilkan jendela jam shift sebagai garis dengan tanda tiap jam,
 * zona toleransi telat, posisi sekarang, serta penanda masuk dan keluar. Mendukung shift lewat tengah malam.
 */
export default function ShiftRuler({
  start,
  end,
  tolerance = 20,
  now = null,
  checkIn = null,
  checkOut = null,
  late = false,
  compact = false,
  className,
}) {
  const s = toMin(start);
  let e = toMin(end);
  if (e <= s) e += 1440;
  const dur = e - s;
  const pct = (m) => {
    if (m == null) return null;
    let d = m - s;
    if (d < -720) d += 1440;
    return Math.max(0, Math.min(100, (d / dur) * 100));
  };
  const nowP = pct(now);
  const inP = pct(checkIn);
  const outP = pct(checkOut);
  const tolP = Math.min(100, (tolerance / dur) * 100);
  const ticks = [];
  for (let m = 60; m < dur; m += 60) ticks.push((m / dur) * 100);
  const label = `Shift ${start} sampai ${end}${checkIn != null ? `, masuk ${String(Math.floor(checkIn / 60)).padStart(2, '0')}:${String(checkIn % 60).padStart(2, '0')}${late ? ' (terlambat)' : ''}` : ''}${checkOut != null ? ', sudah keluar' : ''}`;
  return (
    <div role="img" aria-label={label} className={cx('w-full', className)}>
      <div className={cx('relative', compact ? 'h-5' : 'h-8')}>
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line" />
        <div
          className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-l-full bg-warn-soft"
          style={{ width: `${tolP}%` }}
          title={`Toleransi ${tolerance} menit`}
        />
        {nowP != null && nowP > 0 && (
          <div
            className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-l-full bg-ink/25"
            style={{ width: `${nowP}%` }}
          />
        )}
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute top-1/2 h-2.5 w-px -translate-y-1/2 bg-paper"
            style={{ left: `${t}%` }}
            aria-hidden
          />
        ))}
        {inP != null && (
          <span
            className={cx(
              'absolute top-1/2 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full',
              late ? 'bg-warn' : 'bg-accent',
              compact ? 'h-4' : 'h-6',
            )}
            style={{ left: `${inP}%` }}
            title="Masuk"
          />
        )}
        {outP != null && (
          <span
            className={cx(
              'absolute top-1/2 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink',
              compact ? 'h-4' : 'h-6',
            )}
            style={{ left: `${outP}%` }}
            title="Keluar"
          />
        )}
        {nowP != null && nowP > 0 && nowP < 100 && (
          <span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-2 ring-paper"
            style={{ left: `${nowP}%` }}
            title="Sekarang"
          />
        )}
      </div>
      {!compact && (
        <div className="num mt-0.5 flex justify-between text-xs text-mute">
          <span>{start}</span>
          <span>{end}</span>
        </div>
      )}
    </div>
  );
}
