import { useCallback, useState } from 'react';
import { Badge, Card, EmptyState, ErrorState, MonthPicker, PageHeader, Spinner, cx } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import { currentMonth, dateLabel, timeWita, todayWita } from '../../lib/format';

function Presensi({ month }) {
  const load = useCallback(() => get('/attendance', { month }).then((r) => r.data), [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.length) return <EmptyState title="Belum ada presensi" text="Presensi yang kamu lakukan pada bulan ini akan tampil di sini." />;
  const today = todayWita();
  return (
    <ul className="space-y-2">
      {data.map((a) => (
        <li key={a.id}>
          <Card className="flex items-center justify-between gap-3 !p-3">
            <div>
              <p className="font-semibold">{dateLabel(a.workDate)}</p>
              <p className="text-sm text-mute">Shift {a.shiftName || '—'}{!a.hasLocation ? ' · tanpa lokasi' : ''}{a.source === 'manual' ? ' · dikoreksi owner' : ''}</p>
            </div>
            <div className="space-y-1 text-right">
              <p className="num font-semibold">{timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}</p>
              {!a.checkOutAt && a.workDate < today && <div><Badge tone="warn">Belum presensi keluar</Badge></div>}
              {a.lateMinutes > 0 ? <Badge tone={a.lateMinutes > 20 ? 'danger' : 'warn'}>Telat {a.lateMinutes} mnt</Badge> : <Badge tone="success">Tepat waktu</Badge>}
            </div>
          </Card>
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
  if (!data.length) return <EmptyState title="Belum ada jadwal" text="Owner belum mengatur shift untuk bulan ini." />;
  const today = todayWita();
  return (
    <ul className="space-y-2">
      {data.map((s) => (
        <li key={s.date}>
          <Card className={cx('flex items-center justify-between gap-3 !p-3', s.date === today && 'border-ink')}>
            <div><p className="font-semibold">{dateLabel(s.date)}</p>{s.date === today && <Badge tone="dark">Hari ini</Badge>}</div>
            <div className="text-right"><p className="font-semibold">{s.shiftName}</p><p className="num text-sm text-mute">{s.hours}</p></div>
          </Card>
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
      <div role="tablist" className="mb-4 inline-flex rounded-lg border border-ink bg-paper p-1">
        {[['presensi', 'Presensi'], ['jadwal', 'Jadwal']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('min-h-[44px] rounded-md px-5 text-sm font-semibold', tab === k && 'bg-ink text-paper')}>{l}</button>
        ))}
      </div>
      {tab === 'presensi' ? <Presensi month={month} /> : <Jadwal month={month} />}
    </>
  );
}
