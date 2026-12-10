import { useMemo, useState } from 'react';
import { CalendarPlus, Trash2, Wand2 } from 'lucide-react';
import { Alert, Button, Field, Modal, cx, useConfirm } from '../../../components/ui';
import { useToast } from '../../../lib/contexts';
import { errorMessage, fieldErrors, send } from '../../../lib/api';
import { dateLabel, todayWita } from '../../../lib/format';

/* Utilitas tanggal "YYYY-MM-DD" (UTC, tanpa zona waktu) untuk pilihan rentang cepat. */
const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const dow = (ymd) => new Date(`${ymd}T00:00:00Z`).getUTCDay();
const monthEdge = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
};
const nextMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const WD = [
  ['1', 'Sen'],
  ['2', 'Sel'],
  ['3', 'Rab'],
  ['4', 'Kam'],
  ['5', 'Jum'],
  ['6', 'Sab'],
  ['0', 'Min'],
];

function presets(today) {
  const toSun = (7 - dow(today)) % 7;
  const nextMon = addDays(today, toSun + 1);
  return [
    ['Sisa pekan ini', today, addDays(today, toSun)],
    ['Pekan depan', nextMon, addDays(nextMon, 6)],
    ['Sisa bulan ini', today, monthEdge(today.slice(0, 7))[1]],
    ['Bulan depan', ...monthEdge(nextMonth(today.slice(0, 7)))],
  ];
}

/** Atur jadwal banyak karyawan sekaligus (rentang tanggal & hari dalam seminggu). */
export default function BulkSchedule({ emps, shifts, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const today = todayWita();
  const pre = useMemo(() => presets(today), [today]);
  const active = shifts.filter((s) => s.isActive);
  const [f, setF] = useState({
    all: true,
    ids: [],
    from: pre[0][1],
    to: pre[0][2],
    weekdays: ['0', '1', '2', '3', '4', '5', '6'],
    shiftId: active[0]?.id || '',
    overwrite: true,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const clear = f.shiftId === '';
  const toggle = (k, v) =>
    setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const shift = shifts.find((s) => s.id === f.shiftId);

  async function submit(e) {
    e.preventDefault();
    setErr({});
    if (!f.all && !f.ids.length) return setErr({ form: 'Pilih minimal satu karyawan.' });
    if (!f.weekdays.length) return setErr({ form: 'Pilih minimal satu hari.' });
    const who = f.all
      ? `semua karyawan aktif (${emps.length})`
      : `${f.ids.length} karyawan terpilih`;
    const ok = await confirm({
      title: clear ? 'Kosongkan jadwal?' : 'Terapkan jadwal massal?',
      message: `${clear ? 'Jadwal DIHAPUS (libur)' : `Shift ${shift?.name} ${shift?.startTime}–${shift?.endTime}`} untuk ${who}\n${dateLabel(f.from, false)} s.d. ${dateLabel(f.to, false)}, ${
        f.weekdays.length === 7
          ? 'setiap hari'
          : `hari ${WD.filter(([v]) => f.weekdays.includes(v))
              .map(([, l]) => l)
              .join(', ')}`
      }.${!clear ? (f.overwrite ? '\nJadwal yang sudah ada akan ditimpa.' : '\nHanya hari yang masih kosong yang diisi.') : ''}`,
      tone: clear ? 'danger' : 'primary',
      confirmLabel: clear ? 'Ya, kosongkan' : 'Ya, terapkan',
      icon: clear ? Trash2 : CalendarPlus,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { data } = await send('post', '/schedules/apply', {
        userIds: f.all ? 'all' : f.ids,
        from: f.from,
        to: f.to,
        weekdays: f.weekdays.map(Number),
        shiftId: f.shiftId || null,
        overwrite: f.overwrite,
      });
      toast.success(
        clear
          ? `${data.affected} hari jadwal dikosongkan.`
          : `${data.affected} hari jadwal diatur.`,
      );
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title="Atur jadwal massal">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert tone="info">
          Mengatur banyak hari dan karyawan sekaligus. Hanya untuk hari ini dan setelahnya; tanggal
          yang sudah lewat diubah lewat Detail karyawan.
        </Alert>
        {err.form && <Alert>{err.form}</Alert>}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Karyawan</legend>
          <label className="flex min-h-[40px] items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 accent-accent"
              checked={f.all}
              onChange={(e) => setF({ ...f, all: e.target.checked })}
            />
            Semua karyawan aktif
          </label>
          {!f.all && (
            <div className="mt-1 grid grid-cols-2 gap-1">
              {emps.map((u) => (
                <label
                  key={u.id}
                  className="flex min-h-[40px] items-center gap-2 rounded-xl border border-line px-2 text-sm"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-accent"
                    checked={f.ids.includes(u.id)}
                    onChange={() => toggle('ids', u.id)}
                  />
                  {u.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Rentang tanggal</legend>
          <div className="mb-2 flex flex-wrap gap-2">
            {pre.map(([l, a, b]) => (
              <button
                type="button"
                key={l}
                onClick={() => setF({ ...f, from: a, to: b })}
                className={cx(
                  'min-h-[36px] rounded-full border px-3 text-xs font-semibold transition',
                  f.from === a && f.to === b
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-paper hover:border-ink',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Dari" htmlFor="bf" error={err.from}>
              <input
                id="bf"
                type="date"
                min={today}
                className="input"
                value={f.from}
                onChange={(e) => setF({ ...f, from: e.target.value })}
              />
            </Field>
            <Field label="Sampai" htmlFor="bt" error={err.to}>
              <input
                id="bt"
                type="date"
                min={f.from}
                className="input"
                value={f.to}
                onChange={(e) => setF({ ...f, to: e.target.value })}
              />
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Hari dalam pekan</legend>
          <div className="flex flex-wrap gap-2">
            {WD.map(([v, l]) => (
              <button
                type="button"
                key={v}
                aria-pressed={f.weekdays.includes(v)}
                onClick={() => toggle('weekdays', v)}
                className={cx(
                  'min-h-[40px] min-w-[3rem] rounded-xl border px-3 text-sm font-semibold transition',
                  f.weekdays.includes(v) ? 'border-ink bg-ink text-paper' : 'border-line bg-paper',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setF({ ...f, weekdays: f.weekdays.length === 7 ? [] : WD.map(([v]) => v) })
            }
            className="mt-1 text-xs font-semibold text-info hover:underline"
          >
            {f.weekdays.length === 7 ? 'Kosongkan pilihan' : 'Pilih semua hari'}
          </button>
        </fieldset>
        <Field label="Shift" htmlFor="bs" error={err.shiftId}>
          <select
            id="bs"
            className="input"
            value={f.shiftId}
            onChange={(e) => setF({ ...f, shiftId: e.target.value })}
          >
            {active.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.startTime}–{s.endTime})
              </option>
            ))}
            <option value="">Libur (kosongkan jadwal)</option>
          </select>
        </Field>
        {!clear && (
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-5 w-5 accent-accent"
              checked={f.overwrite}
              onChange={(e) => setF({ ...f, overwrite: e.target.checked })}
            />
            Timpa jadwal yang sudah ada (jika tidak dicentang, hanya hari kosong yang diisi)
          </label>
        )}
        <Button
          type="submit"
          variant={clear ? 'dangerSolid' : 'primary'}
          icon={clear ? Trash2 : Wand2}
          loading={busy}
          className="w-full"
        >
          {clear ? 'Kosongkan jadwal' : 'Terapkan jadwal'}
        </Button>
      </form>
    </Modal>
  );
}
