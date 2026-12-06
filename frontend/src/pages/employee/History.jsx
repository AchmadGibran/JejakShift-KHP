import { useCallback, useState } from 'react';
import {
  Badge,
  EmptyState,
  ErrorState,
  MonthPicker,
  PageHeader,
  Segmented,
  Spinner,
  cx,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import { currentMonth, dateLabel, timeWita, todayWita } from '../../lib/format';

function Presensi({ month }) {
  const load = useCallback(async () => {
    const [att, rules] = await Promise.all([get('/attendance', { month }), get('/settings/rules')]);
    return { rows: att.data, tolerance: rules.data.late_tolerance_min };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.rows.length)
    return (
      <EmptyState title="Belum ada presensi" text="Presensimu bulan ini akan tampil di sini." />
    );
  const today = todayWita();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
      {data.rows.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 p-3.5">
          <div className="min-w-0">
            <p className="font-semibold">{dateLabel(a.workDate)}</p>
            <p className="text-sm text-mute">
              Shift {a.shiftName || '—'}
              {a.source === 'manual' ? ', dikoreksi owner' : ''}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <p className="num font-semibold">
              {timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}
            </p>
            {!a.checkOutAt && a.workDate < today ? (
              <Badge tone="warn">Belum presensi keluar</Badge>
            ) : a.lateMinutes > data.tolerance ? (
              <Badge tone="warn">Telat {a.lateMinutes} mnt</Badge>
            ) : (
              <Badge tone="success">Tepat waktu</Badge>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Jadwal({ month }) {
  const load = useCallback(async () => {
    const [sc, sh] = await Promise.all([get('/schedules', { month }), get('/shifts')]);
    const hours = Object.fromEntries(sh.data.map((s) => [s.id, `${s.startTime}–${s.endTime}`]));
    return sc.data.map((s) => ({ ...s, hours: hours[s.shiftId] || '' }));
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.length)
    return (
      <EmptyState title="Belum ada jadwal" text="Owner belum mengatur shift untuk bulan ini." />
    );
  const today = todayWita();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
      {data.map((s) => (
        <li
          key={s.date}
          className={cx(
            'flex items-center justify-between gap-3 p-3.5',
            s.date === today && 'bg-ink text-paper',
            s.date < today && 'opacity-60',
          )}
        >
          <p className="font-semibold">
            {dateLabel(s.date)}
            {s.date === today && ' (hari ini)'}
          </p>
          <div className="text-right">
            <p className="font-semibold">{s.shiftName}</p>
            <p className="num text-sm opacity-70">{s.hours}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function History() {
  const [month, setMonth] = useState(currentMonth());
  const [tab, setTab] = useState('presensi');
  return (
    <>
      <PageHeader title="Riwayat" actions={<MonthPicker value={month} onChange={setMonth} />} />
      <div className="mb-4">
        <Segmented
          label="Tampilan"
          value={tab}
          onChange={setTab}
          options={[
            ['presensi', 'Presensi'],
            ['jadwal', 'Jadwal'],
          ]}
        />
      </div>
      {tab === 'presensi' ? <Presensi month={month} /> : <Jadwal month={month} />}
    </>
  );
}
