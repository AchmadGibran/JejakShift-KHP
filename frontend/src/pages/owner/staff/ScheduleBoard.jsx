import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Power, PowerOff, Save, Wand2 } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  MonthPicker,
  Spinner,
  cx,
  useConfirm,
} from '../../../components/ui';
import { useAsync } from '../../../lib/hooks';
import { useToast } from '../../../lib/contexts';
import { errorMessage, get, send } from '../../../lib/api';
import { currentMonth, dayNumber, weekdayShort } from '../../../lib/format';
import ShiftForm from './ShiftForm';
import BulkSchedule from './BulkSchedule';

/** Tabel jadwal bulanan: shift per karyawan per tanggal, beserta daftar shift. */
export default function ScheduleBoard() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(currentMonth());
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [shiftForm, setShiftForm] = useState(null);
  const [bulk, setBulk] = useState(false);
  const load = useCallback(async () => {
    const [e, s, sc] = await Promise.all([
      get('/employees'),
      get('/shifts'),
      get('/schedules', { month }),
    ]);
    return { emps: e.data.filter((x) => x.isActive), shifts: s.data, sch: sc.data };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  const days = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return Array.from(
      { length: new Date(y, m, 0).getDate() },
      (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
    );
  }, [month]);
  const base = useMemo(
    () => Object.fromEntries((data?.sch || []).map((s) => [`${s.userId}|${s.date}`, s.shiftId])),
    [data],
  );
  const value = (u, d) => (`${u}|${d}` in edits ? edits[`${u}|${d}`] : base[`${u}|${d}`] || '');
  const dirty = Object.keys(edits).length;

  async function save() {
    if (
      !(await confirm({
        title: 'Simpan perubahan jadwal?',
        message: `${dirty} sel jadwal akan diperbarui.`,
        tone: 'primary',
        confirmLabel: 'Ya, simpan',
        icon: Save,
      }))
    )
      return;
    setSaving(true);
    const body = Object.entries(edits).map(([k, v]) => {
      const [userId, date] = k.split('|');
      return { userId, date, shiftId: v || null };
    });
    try {
      await send('put', '/schedules', body);
      toast.success('Jadwal disimpan.');
      setEdits({});
      await reload();
    } catch (x) {
      toast.error(errorMessage(x));
    } finally {
      setSaving(false);
    }
  }
  async function setShiftActive(s, isActive) {
    const ok = await confirm({
      title: isActive ? `Aktifkan shift ${s.name}?` : `Nonaktifkan shift ${s.name}?`,
      message: isActive
        ? 'Shift bisa dipilih lagi di jadwal.'
        : 'Seluruh jadwal shift ini mulai hari ini akan DIKOSONGKAN untuk semua karyawan sekaligus. Riwayat tanggal yang sudah lewat tetap aman.',
      tone: isActive ? 'success' : 'danger',
      confirmLabel: isActive ? 'Ya, aktifkan' : 'Ya, nonaktifkan',
      icon: isActive ? Power : PowerOff,
    });
    if (!ok) return;
    try {
      const { data: d } = await send('patch', `/shifts/${s.id}/active`, {
        isActive,
        clearFuture: true,
      });
      toast.success(
        isActive
          ? 'Shift diaktifkan.'
          : `Shift dinonaktifkan, ${d.cleared} hari jadwal dikosongkan.`,
      );
      setEdits({});
      await reload();
    } catch (x) {
      toast.error(errorMessage(x));
    }
  }
  const change = (u, d, v) =>
    setEdits((e) => {
      const n = { ...e };
      if ((base[`${u}|${d}`] || '') === v) delete n[`${u}|${d}`];
      else n[`${u}|${d}`] = v;
      return n;
    });

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const initial = (id) => data.shifts.find((s) => s.id === id)?.name?.[0] || '';
  const activeShifts = data.shifts.filter((s) => s.isActive);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <MonthPicker
          value={month}
          onChange={(m) => {
            setMonth(m);
            setEdits({});
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="dark"
            icon={Wand2}
            disabled={!data.emps.length}
            onClick={() => setBulk(true)}
          >
            Atur jadwal massal
          </Button>
          <Button variant="secondary" icon={Plus} onClick={() => setShiftForm({})}>
            Tambah shift
          </Button>
          <Button variant="primary" icon={Save} loading={saving} disabled={!dirty} onClick={save}>
            Simpan perubahan{dirty ? ` (${dirty})` : ''}
          </Button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {data.shifts.map((s) => (
          <div
            key={s.id}
            className={cx(
              'flex items-center gap-1 rounded-2xl border bg-paper p-1 pl-3',
              s.isActive ? 'border-line' : 'border-dashed border-line opacity-70',
            )}
          >
            <span>
              <strong>{s.name[0]}</strong> = {s.name} {s.startTime}–{s.endTime}
              {!s.isActive && <span className="ml-1 text-xs text-mute">(nonaktif)</span>}
            </span>
            <Button
              variant="edit"
              size="sm"
              icon={Pencil}
              onClick={() => setShiftForm(s)}
              aria-label={`Ubah shift ${s.name}`}
              title="Ubah"
            />
            <Button
              variant={s.isActive ? 'danger' : 'success'}
              size="sm"
              icon={s.isActive ? PowerOff : Power}
              onClick={() => setShiftActive(s, !s.isActive)}
              aria-label={`${s.isActive ? 'Nonaktifkan' : 'Aktifkan'} shift ${s.name}`}
              title={s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            />
          </div>
        ))}
      </div>
      {!data.emps.length ? (
        <EmptyState title="Belum ada karyawan aktif" />
      ) : (
        <>
          <p className="mb-2 text-xs text-mute md:hidden">
            Geser tabel ke samping untuk melihat tanggal lain.
          </p>
          <Card className="overflow-x-auto !p-0">
            <table className="border-collapse text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-[7rem] bg-paper p-2 text-left">
                    Karyawan
                  </th>
                  {days.map((d) => (
                    <th
                      key={d}
                      className={cx(
                        'min-w-[3.25rem] p-1 text-center font-semibold',
                        weekdayShort(d) === 'Min' && 'bg-brand-soft',
                      )}
                    >
                      <div>{dayNumber(d)}</div>
                      <div className="font-normal text-mute">{weekdayShort(d)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.emps.map((u) => (
                  <tr key={u.id} className="border-t border-line/70">
                    <td className="sticky left-0 z-10 bg-paper p-2 font-semibold">
                      <Link
                        to={`/owner/karyawan/${u.id}?month=${month}`}
                        className="block max-w-[7rem] truncate hover:underline"
                      >
                        {u.name}
                      </Link>
                    </td>
                    {days.map((d) => (
                      <td
                        key={d}
                        className={cx('p-0.5', `${u.id}|${d}` in edits && 'bg-warn-soft')}
                      >
                        <select
                          aria-label={`${u.name} tanggal ${d}`}
                          className="h-9 w-full rounded-lg border border-line bg-paper text-center transition hover:border-ink/40"
                          value={value(u.id, d)}
                          onChange={(e) => change(u.id, d, e.target.value)}
                        >
                          <option value="">–</option>
                          {(value(u.id, d) && !activeShifts.some((s) => s.id === value(u.id, d))
                            ? data.shifts
                            : activeShifts
                          ).map((s) => (
                            <option key={s.id} value={s.id}>
                              {initial(s.id)}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      {shiftForm && (
        <ShiftForm
          shift={shiftForm.id ? shiftForm : null}
          onClose={() => setShiftForm(null)}
          onDone={reload}
        />
      )}
      {bulk && (
        <BulkSchedule
          emps={data.emps}
          shifts={data.shifts}
          onClose={() => setBulk(false)}
          onDone={() => {
            setEdits({});
            reload();
          }}
        />
      )}
    </>
  );
}
