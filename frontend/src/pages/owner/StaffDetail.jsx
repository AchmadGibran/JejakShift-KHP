import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Pencil } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  MonthPicker,
  PageHeader,
  Spinner,
  cx,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import {
  DAY_STATUS_UI,
  currentMonth,
  dateLabel,
  duration,
  monthLabel,
  rupiah,
  timeWita,
  weekdayShort,
} from '../../lib/format';
import EditDayModal, { DAY_OPTIONS } from './staff/EditDayModal';

const UI = DAY_STATUS_UI;

export default function StaffDetail() {
  const { id } = useParams();
  const [sp, setSp] = useSearchParams();
  const month = sp.get('month') || currentMonth();
  const [edit, setEdit] = useState(null);
  const [auto, setAuto] = useState(false);
  const load = useCallback(async () => {
    const [d, s] = await Promise.all([
      get(`/employees/${id}/month-detail`, { month }),
      get('/shifts'),
    ]);
    return { ...d.data, shifts: s.data };
  }, [id, month]);
  const { data, error, loading, reload } = useAsync(load);

  useEffect(() => {
    // dari tombol Koreksi di halaman Presensi: ?date=YYYY-MM-DD
    const d = sp.get('date');
    if (d && data && !data.locked && d <= data.today && !auto) {
      setAuto(true);
      setEdit({ date: d, status: 'hadir' });
    }
  }, [data, sp, auto]);

  const rows = useMemo(() => {
    if (!data) return [];
    const [y, m] = month.split('-').map(Number);
    const by = (arr) => Object.fromEntries(arr.map((x) => [x.date, x]));
    const sch = by(data.schedule);
    const att = by(data.attendance);
    const ov = by(data.overrides);
    const pd = by(data.payroll?.days || []);
    return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`;
      const future = date > data.today;
      const p = pd[date];
      const key = !sch[date] ? 'libur' : future ? 'terjadwal' : p?.status || 'belum_berlangsung';
      return { date, future, key, sch: sch[date], att: att[date], ov: ov[date], p };
    });
  }, [data, month]);

  const back = (
    <Link
      to="/owner/karyawan"
      className="mb-2 inline-flex min-h-[36px] items-center gap-1 text-sm font-semibold text-info hover:underline"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Daftar karyawan
    </Link>
  );
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const pay = data.payroll;
  const s = pay?.summary;
  const t = pay?.totals;
  const hasFuture = rows.some((r) => r.future);
  const stat = [
    ['Gaji harian', rupiah(data.employee.dailyWage)],
    ['Hari terjadwal', s?.scheduledDays ?? 0],
    ['Hadir', (s?.present ?? 0) + (s?.late ?? 0)],
    ['Terlambat', s?.late ?? 0],
    ['Izin / Sakit', (s?.leave ?? 0) + (s?.sick ?? 0)],
    ['Alpa / Izin ditolak', (s?.absent ?? 0) + (s?.rejectedLeave ?? 0)],
    ['Total potongan', rupiah(t?.totalDeductions ?? 0)],
    [
      month >= currentMonth() ? 'Proyeksi gaji bersih' : 'Gaji bersih',
      pay?.netSalary == null ? '—' : rupiah(pay.netSalary),
    ],
  ];
  return (
    <>
      <PageHeader
        back={back}
        title={data.employee.name}
        subtitle={`Rincian ${monthLabel(month)}, @${data.employee.username}`}
        actions={
          <>
            <Badge tone={data.employee.isActive ? 'success' : 'neutral'} dot>
              {data.employee.isActive ? 'Aktif' : 'Nonaktif'}
            </Badge>
            <MonthPicker
              value={month}
              onChange={(m) => {
                setAuto(true);
                setSp({ month: m });
              }}
            />
          </>
        }
      />
      {data.locked && (
        <div className="mb-3">
          <Alert tone="warn">
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4" aria-hidden />
              Gaji bulan ini sudah dikunci. Buka kunci di menu Gaji untuk mengubah status hari.
            </span>
          </Alert>
        </div>
      )}
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stat.map(([l, v], i) => (
          <div
            key={l}
            className={cx(
              'rounded-2xl border p-3',
              i === 7 ? 'border-ink bg-ink text-paper' : 'border-line bg-paper',
              i >= 6 && 'hidden md:block',
            )}
          >
            <p className={cx('text-xs font-semibold', i === 7 ? 'text-paper/70' : 'text-mute')}>
              {l}
            </p>
            <p className="num mt-0.5 break-words text-lg font-medium xl:text-xl">{v}</p>
          </div>
        ))}
      </div>
      <ul className="space-y-2 xl:hidden">
        {rows.map((r) => {
          const [label, tone] = UI[r.key];
          const off = r.future || data.locked;
          const tot = r.p ? r.p.fine + r.p.deduction + r.p.penalty : 0;
          return (
            <li key={r.date}>
              <div
                className={cx(
                  'flex items-center gap-3 rounded-2xl border bg-paper p-3',
                  sp.get('date') === r.date ? 'border-warn' : 'border-line',
                  r.future && 'opacity-60',
                )}
              >
                <div className="w-11 shrink-0 text-center">
                  <p className="numeral text-2xl leading-none">{Number(r.date.slice(8))}</p>
                  <p className="text-xs text-mute">{weekdayShort(r.date)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={tone}>
                      {r.key === 'terlambat' ? `Telat ${duration(r.p.lateMinutes)}` : label}
                    </Badge>
                    {(r.att?.source === 'manual' || r.p?.manual) && (
                      <Badge tone="brand">Manual</Badge>
                    )}
                  </div>
                  <p className="num mt-1 text-xs text-mute">
                    {r.sch
                      ? `${r.sch.shiftName} ${r.sch.startTime}–${r.sch.endTime}`
                      : 'Tidak dijadwalkan'}
                    {r.att ? `, ${timeWita(r.att.checkInAt)}–${timeWita(r.att.checkOutAt)}` : ''}
                  </p>
                  {tot > 0 && (
                    <p className="num text-xs font-semibold text-danger">− {rupiah(tot)}</p>
                  )}
                </div>
                {!off && (
                  <Button
                    variant="edit"
                    size="sm"
                    icon={Pencil}
                    onClick={() =>
                      setEdit({
                        date: r.date,
                        status:
                          r.key === 'terlambat'
                            ? 'hadir'
                            : DAY_OPTIONS.some(([k]) => k === r.key)
                              ? r.key
                              : 'hadir',
                      })
                    }
                    aria-label={`Ubah ${dateLabel(r.date)}`}
                  />
                )}
              </div>
            </li>
          );
        })}
        <li className="rounded-2xl bg-chrome p-4 text-white">
          <div className="flex justify-between text-sm">
            <span className="text-white/70">Total potongan</span>
            <span className="num">{rupiah(t?.totalDeductions ?? 0)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>{month >= currentMonth() ? 'Proyeksi gaji bersih' : 'Gaji bersih'}</span>
            <span className="numeral text-xl">
              {pay?.netSalary == null ? '—' : rupiah(pay.netSalary)}
            </span>
          </div>
        </li>
      </ul>
      <Card className="hidden overflow-x-auto !p-0 xl:block">
        <table className="w-full min-w-[62rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-wash/60">
              <th className="th">Tanggal</th>
              <th className="th">Shift</th>
              <th className="th">Masuk</th>
              <th className="th">Keluar</th>
              <th className="th">Status</th>
              <th className="th text-right">Potongan harian</th>
              <th className="th text-right">Denda telat</th>
              <th className="th text-right">Penalti</th>
              <th className="th text-right">Total potongan</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const [label, tone] = UI[r.key];
              const sel =
                r.key === 'terlambat'
                  ? 'hadir'
                  : DAY_OPTIONS.some(([k]) => k === r.key)
                    ? r.key
                    : '';
              const off = r.future || data.locked;
              const tot = r.p ? r.p.fine + r.p.deduction + r.p.penalty : 0;
              return (
                <tr
                  key={r.date}
                  className={cx(
                    'border-b border-line/70 last:border-0',
                    r.future && 'bg-wash/50 text-mute',
                    r.key === 'libur' && !r.future && 'bg-wash/30',
                    sp.get('date') === r.date && 'bg-warn-soft/60',
                  )}
                >
                  <td className="p-3 font-medium">
                    {r.date.slice(8)} {weekdayShort(r.date)}
                  </td>
                  <td className="p-3">
                    {r.sch ? (
                      <>
                        {r.sch.shiftName}
                        <div className="text-xs text-mute">
                          {r.sch.startTime}–{r.sch.endTime}
                        </div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="num p-3">{r.att ? timeWita(r.att.checkInAt) : '—'}</td>
                  <td className="num p-3">{r.att ? timeWita(r.att.checkOutAt) : '—'}</td>
                  <td className="p-3">
                    {r.future ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                        {r.sch ? 'Terkunci · terjadwal' : 'Terkunci'}
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Status ${dateLabel(r.date)}`}
                          disabled={off}
                          value={sel}
                          onChange={(e) =>
                            e.target.value !== sel &&
                            setEdit({ date: r.date, status: e.target.value })
                          }
                          className={cx(
                            'h-9 rounded-xl border bg-paper px-2 text-sm font-semibold transition disabled:opacity-60',
                            {
                              success: 'border-accent/50 text-accent-dark',
                              warn: 'border-warn/50 text-warn',
                              info: 'border-info/50 text-info',
                              danger: 'border-danger/50 text-danger',
                              neutral: 'border-line',
                            }[tone],
                          )}
                        >
                          {!sel && (
                            <option value="" disabled>
                              {label}
                            </option>
                          )}
                          {DAY_OPTIONS.map(([k, l]) => (
                            <option key={k} value={k}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {r.key === 'terlambat' && (
                          <Badge tone="warn">Telat {duration(r.p.lateMinutes)}</Badge>
                        )}
                        {(r.att?.source === 'manual' || r.p?.manual) && (
                          <Badge tone="brand">Manual</Badge>
                        )}
                      </div>
                    )}
                    {(r.ov?.note || (r.att?.source === 'manual' && r.att.reviewNote)) && (
                      <p className="mt-1 max-w-[16rem] text-xs text-mute">
                        Alasan: {r.ov?.note || r.att.reviewNote}
                      </p>
                    )}
                  </td>
                  <td className="num p-3 text-right">
                    {r.p?.deduction ? rupiah(r.p.deduction) : '—'}
                  </td>
                  <td className="num p-3 text-right">{r.p?.fine ? rupiah(r.p.fine) : '—'}</td>
                  <td className="num p-3 text-right">{r.p?.penalty ? rupiah(r.p.penalty) : '—'}</td>
                  <td className={cx('num p-3 text-right font-bold', tot > 0 && 'text-danger')}>
                    {tot ? rupiah(tot) : '—'}
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      variant="edit"
                      size="sm"
                      icon={Pencil}
                      disabled={off}
                      onClick={() => setEdit({ date: r.date, status: sel || 'hadir' })}
                      aria-label={`Ubah ${dateLabel(r.date)}`}
                      title={off ? 'Terkunci' : 'Ubah status / jam'}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-line bg-wash/60 font-semibold">
            <tr>
              <td colSpan={5} className="p-3">
                Jumlah bulan ini
              </td>
              <td className="num p-3 text-right">{rupiah(t?.absenceDeductions ?? 0)}</td>
              <td className="num p-3 text-right">{rupiah(t?.lateFines ?? 0)}</td>
              <td className="num p-3 text-right">{rupiah(t?.absencePenalties ?? 0)}</td>
              <td className="num p-3 text-right">
                {rupiah(
                  (t?.absenceDeductions ?? 0) + (t?.lateFines ?? 0) + (t?.absencePenalties ?? 0),
                )}
              </td>
              <td />
            </tr>
            <tr>
              <td colSpan={8} className="p-3">
                Kasbon dipotong bulan ini
              </td>
              <td className="num p-3 text-right">{rupiah(t?.kasbon ?? 0)}</td>
              <td />
            </tr>
            <tr className="text-base">
              <td colSpan={8} className="p-3">
                {month >= currentMonth() ? 'Proyeksi gaji bersih' : 'Gaji bersih'}
              </td>
              <td className="num p-3 text-right text-accent-dark">
                {pay?.netSalary == null ? '—' : rupiah(pay.netSalary)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </Card>
      <div className="mt-3 space-y-1 text-xs text-mute">
        {hasFuture && (
          <p className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Tanggal setelah {dateLabel(data.today)} terkunci sampai harinya tiba.
          </p>
        )}
        <p>
          Status “Terlambat” muncul otomatis dari jam masuk. Untuk mengubahnya, pilih Hadir lalu
          koreksi jam masuk.
        </p>
      </div>
      {edit && (
        <EditDayModal
          detail={data}
          shifts={data.shifts}
          date={edit.date}
          status={edit.status}
          onClose={() => setEdit(null)}
          onDone={reload}
        />
      )}
    </>
  );
}
