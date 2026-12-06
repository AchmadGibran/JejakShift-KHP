import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Pencil, Save } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Modal,
  MonthPicker,
  PageHeader,
  Spinner,
  cx,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import {
  DAY_STATUS_UI,
  currentMonth,
  dateLabel,
  monthLabel,
  rupiah,
  timeWita,
  weekdayShort,
} from '../../lib/format';

const UI = DAY_STATUS_UI;
const OPTIONS = [
  ['hadir', 'Hadir'],
  ['izin', 'Izin'],
  ['sakit', 'Sakit'],
  ['alpa', 'Alpa'],
  ['libur', 'Libur'],
];
const HINT = {
  hadir: [
    'info',
    'Isi jam masuk. Keterlambatan dan dendanya dihitung otomatis dari jam mulai shift.',
  ],
  izin: [
    'info',
    'Dihitung izin: potong 1 hari gaji, tanpa denda. Presensi hari itu (jika ada) dihapus.',
  ],
  sakit: [
    'info',
    'Dihitung sakit: potong 1 hari gaji, tanpa denda. Presensi hari itu (jika ada) dihapus.',
  ],
  alpa: [
    'warn',
    'Dihitung alpa: potong 1 hari gaji + denda alpa. Presensi hari itu (jika ada) dihapus.',
  ],
  libur: [
    'warn',
    'Jadwal hari itu dihapus: bukan hari kerja dan tidak dibayar. Presensi hari itu (jika ada) dihapus.',
  ],
};
const CHIP = {
  hadir: 'border-accent bg-accent text-on-accent',
  izin: 'border-info bg-info text-on-info',
  sakit: 'border-info bg-info text-on-info',
  alpa: 'border-danger bg-danger text-on-danger',
  libur: 'border-ink bg-ink text-paper',
};

function EditDay({ detail, shifts, date, status: initial, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const sch = detail.schedule.find((s) => s.date === date);
  const att = detail.attendance.find((a) => a.date === date);
  const pd = detail.payroll?.days?.find((d) => d.date === date);
  const activeShifts = shifts.filter((s) => s.isActive);
  const [f, setF] = useState({
    status: initial,
    shiftId: activeShifts[0]?.id || '',
    note: '',
    checkInTime: att ? timeWita(att.checkInAt) : sch?.startTime || '08:00',
    checkOutTime: att?.checkOutAt ? timeWita(att.checkOutAt) : '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const current = !sch ? 'libur' : pd?.status || 'belum_berlangsung';
  const needShift = !sch && f.status !== 'libur';

  async function submit(e) {
    e.preventDefault();
    setErr({});
    const ok = await confirm({
      title: 'Simpan perubahan status?',
      message: `${detail.employee.name} · ${dateLabel(date)}\n${UI[current][0]} → ${OPTIONS.find(([k]) => k === f.status)[1]}${f.status === 'hadir' ? ` (masuk ${f.checkInTime}${f.checkOutTime ? `, keluar ${f.checkOutTime}` : ''})` : ''}\nAlasan: ${f.note || '—'}\n\nPerubahan memengaruhi potongan dan gaji bulan ini dan tercatat di log.`,
      tone: f.status === 'alpa' || f.status === 'libur' ? 'warn' : 'primary',
      confirmLabel: 'Ya, simpan',
      icon: Save,
    });
    if (!ok) return;
    setBusy(true);
    const body = {
      status: f.status,
      note: f.note,
      ...(needShift ? { shiftId: f.shiftId } : {}),
      ...(f.status === 'hadir'
        ? { checkInTime: f.checkInTime, checkOutTime: f.checkOutTime || null }
        : {}),
    };
    try {
      await send('put', `/employees/${detail.employee.id}/days/${date}`, body);
      toast.success('Status hari tersimpan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Ubah status · ${dateLabel(date)}`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-mute">
          {detail.employee.name} ·{' '}
          {sch ? `${sch.shiftName} ${sch.startTime}–${sch.endTime}` : 'tanpa jadwal (libur)'} ·
          status sekarang <strong className="text-ink">{UI[current][0]}</strong>
        </p>
        {err.form && <Alert>{err.form}</Alert>}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Status baru</legend>
          <div className="flex flex-wrap gap-2">
            {OPTIONS.map(([k, l]) => (
              <label
                key={k}
                className={cx(
                  'flex min-h-[44px] cursor-pointer items-center rounded-xl border px-4 text-sm font-semibold transition',
                  f.status === k ? CHIP[k] : 'border-line bg-paper hover:border-ink/30',
                )}
              >
                <input
                  type="radio"
                  name="st"
                  className="sr-only"
                  checked={f.status === k}
                  onChange={() => setF({ ...f, status: k })}
                />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <Alert tone={HINT[f.status][0]}>{HINT[f.status][1]}</Alert>
        {needShift && (
          <Field
            label="Shift hari itu"
            htmlFor="ds"
            error={err.shiftId}
            hint="Hari ini sebelumnya libur, jadi perlu dijadwalkan dulu."
          >
            <select id="ds" className="input" value={f.shiftId} onChange={set('shiftId')}>
              {activeShifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime}–{s.endTime})
                </option>
              ))}
            </select>
          </Field>
        )}
        {f.status === 'hadir' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jam masuk (WITA)" htmlFor="di" error={err.checkInTime}>
              <input
                id="di"
                type="time"
                className="input"
                value={f.checkInTime}
                onChange={set('checkInTime')}
              />
            </Field>
            <Field
              label="Jam keluar (opsional)"
              htmlFor="do"
              error={err.checkOutTime}
              hint="Lewat tengah malam? Isi 00:10 dst."
            >
              <input
                id="do"
                type="time"
                className="input"
                value={f.checkOutTime}
                onChange={set('checkOutTime')}
              />
            </Field>
          </div>
        )}
        <Field label="Alasan perubahan" htmlFor="dn" error={err.note}>
          <textarea
            id="dn"
            rows={2}
            maxLength={300}
            className="input"
            value={f.note}
            onChange={set('note')}
            placeholder="Contoh: lupa presensi, ponsel rusak, tukar shift"
          />
        </Field>
        <Button type="submit" variant="primary" icon={Save} loading={busy} className="w-full">
          Simpan perubahan
        </Button>
      </form>
    </Modal>
  );
}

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
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            <p className="num mt-0.5 text-lg font-medium sm:text-xl">{v}</p>
          </div>
        ))}
      </div>
      <ul className="space-y-2 md:hidden">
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
                      {r.key === 'terlambat' ? `Telat ${r.p.lateMinutes} mnt` : label}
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
                            : OPTIONS.some(([k]) => k === r.key)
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
      <Card className="hidden overflow-x-auto !p-0 md:block">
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
                r.key === 'terlambat' ? 'hadir' : OPTIONS.some(([k]) => k === r.key) ? r.key : '';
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
                          {OPTIONS.map(([k, l]) => (
                            <option key={k} value={k}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {r.key === 'terlambat' && (
                          <Badge tone="warn">Terlambat {r.p.lateMinutes} mnt</Badge>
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
        <EditDay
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
