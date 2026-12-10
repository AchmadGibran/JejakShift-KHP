import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { currentMonth, dateLabel, lateStatus, timeWita, todayWita } from '../../lib/format';

function Presensi({ month }) {
  const load = useCallback(async () => {
    const [att, rules] = await Promise.all([get('/attendance', { month }), get('/settings/rules')]);
    return { rows: att.data, rules: rules.data };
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
      {data.rows.map((a) => {
        const st = lateStatus(a.lateMinutes, data.rules);
        return (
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
              {a.ownerReview === 'invalid' ? (
                <Badge tone="danger">Alpa (tidak valid)</Badge>
              ) : !a.checkOutAt && a.workDate < today && st.label !== 'Alpa' ? (
                <Badge tone="warn">Belum presensi keluar</Badge>
              ) : (
                <Badge tone={st.tone}>{st.label}</Badge>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ScheduleRow({ s, today }) {
  const isToday = s.date === today;
  return (
    <li
      className={cx(
        'flex items-center justify-between gap-3 p-3.5',
        isToday && 'bg-ink text-paper',
      )}
    >
      <div className="min-w-0">
        {isToday && <p className="text-xs font-semibold opacity-70">Hari ini</p>}
        <p className="font-semibold">{dateLabel(s.date)}</p>
      </div>
      <div className="text-right">
        <p className="font-semibold">{s.shiftName}</p>
        <p className="num text-sm opacity-70">{s.hours}</p>
      </div>
    </li>
  );
}

const List = ({ items, today, className }) => (
  <ul
    className={cx(
      'divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper',
      className,
    )}
  >
    {items.map((s) => (
      <ScheduleRow key={s.date} s={s} today={today} />
    ))}
  </ul>
);

/**
 * Jadwal: hari ini selalu paling atas, lalu hari-hari berikutnya. Hari yang sudah lewat dipisah ke
 * bagian sendiri di bawah (terbaru dulu) agar karyawan tidak perlu menggulir mencari jadwalnya.
 */
function Jadwal({ month }) {
  const load = useCallback(async () => {
    const [sc, sh] = await Promise.all([get('/schedules', { month }), get('/shifts')]);
    const hours = Object.fromEntries(sh.data.map((s) => [s.id, `${s.startTime}–${s.endTime}`]));
    return sc.data
      .map((s) => ({ ...s, hours: hours[s.shiftId] || '' }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.length)
    return (
      <EmptyState title="Belum ada jadwal" text="Owner belum mengatur shift untuk bulan ini." />
    );
  const today = todayWita();
  const upcoming = data.filter((s) => s.date >= today);
  const past = data.filter((s) => s.date < today).reverse();
  const noShiftToday =
    upcoming.length > 0 && upcoming[0].date !== today && month === currentMonth();

  return (
    <div className="space-y-4">
      {upcoming.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-mute">
            {month === currentMonth() ? 'Hari ini dan berikutnya' : 'Jadwal'}
          </h2>
          {noShiftToday && (
            <p className="mb-2 rounded-xl bg-wash px-3.5 py-2.5 text-sm">
              Hari ini kamu tidak dijadwalkan.
            </p>
          )}
          <List items={upcoming} today={today} />
        </section>
      )}
      {past.length > 0 &&
        (upcoming.length > 0 ? (
          <details className="group">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between rounded-xl border border-line bg-paper px-3.5 text-sm font-semibold text-mute hover:text-ink">
              Sudah lewat ({past.length} hari)
              <span className="text-xs font-medium group-open:hidden">Tampilkan</span>
              <span className="hidden text-xs font-medium group-open:inline">Sembunyikan</span>
            </summary>
            <List items={past} today={today} className="mt-2 opacity-80" />
          </details>
        ) : (
          <section>
            <h2 className="mb-2 text-sm font-semibold text-mute">Sudah lewat</h2>
            <List items={past} today={today} className="opacity-80" />
          </section>
        ))}
    </div>
  );
}

export default function History() {
  const [params, setParams] = useSearchParams();
  const [month, setMonth] = useState(currentMonth());
  const tab = params.get('tab') === 'jadwal' ? 'jadwal' : 'presensi';
  const setTab = (next) => setParams(next === 'jadwal' ? { tab: 'jadwal' } : {}, { replace: true });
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
