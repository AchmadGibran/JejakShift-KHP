import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Eye,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Save,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  MonthPicker,
  PageHeader,
  Segmented,
  Spinner,
  cx,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import {
  currentMonth,
  dateLabel,
  dayNumber,
  rupiah,
  todayWita,
  weekdayShort,
} from '../../lib/format';

/* ---------------- Karyawan ---------------- */
function EmployeeForm({ emp, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({
    name: emp?.name || '',
    username: emp?.username || '',
    dailyWage: emp?.dailyWage ?? '',
    phone: emp?.phone || '',
    password: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr({});
    const wageChanged = emp && Number(f.dailyWage) !== emp.dailyWage;
    const ok = await confirm({
      title: emp ? 'Simpan perubahan karyawan?' : 'Tambah karyawan baru?',
      message: emp
        ? `Data ${emp.name} akan diperbarui.${wageChanged ? `\nGaji harian berubah menjadi ${rupiah(Number(f.dailyWage))} dan memengaruhi hitungan gaji bulan yang belum dikunci.` : ''}${f.password ? '\nKata sandi karyawan akan diganti.' : ''}`
        : `${f.name || 'Karyawan'} akan dibuat dengan gaji harian ${rupiah(Number(f.dailyWage) || 0)}.`,
      tone: 'primary',
      confirmLabel: 'Ya, simpan',
      icon: Save,
    });
    if (!ok) return;
    setBusy(true);
    const body = { name: f.name, dailyWage: Number(f.dailyWage), phone: f.phone };
    if (f.password) body.password = f.password;
    try {
      if (emp) await send('put', `/employees/${emp.id}`, body);
      else await send('post', '/employees', { ...body, username: f.username });
      toast.success(emp ? 'Data karyawan disimpan.' : 'Karyawan ditambahkan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={emp ? 'Ubah karyawan' : 'Tambah karyawan'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama" htmlFor="en" error={err.name}>
          <input id="en" className="input" value={f.name} onChange={set('name')} />
        </Field>
        <Field
          label="Username"
          htmlFor="eu"
          error={err.username}
          hint="Huruf kecil, angka, titik, strip."
        >
          <input
            id="eu"
            className="input"
            value={f.username}
            onChange={set('username')}
            disabled={!!emp}
            autoCapitalize="none"
          />
        </Field>
        <Field
          label="Gaji harian (Rp)"
          htmlFor="eg"
          error={err.dailyWage}
          hint="Gaji bulan = gaji harian × jumlah hari terjadwal."
        >
          <input
            id="eg"
            type="number"
            min="0"
            className="input"
            value={f.dailyWage}
            onChange={set('dailyWage')}
          />
        </Field>
        <Field label="Telepon (opsional)" htmlFor="ep" error={err.phone}>
          <input id="ep" className="input" value={f.phone} onChange={set('phone')} />
        </Field>
        <Field
          label={emp ? 'Kata sandi baru (kosongkan jika tidak diganti)' : 'Kata sandi'}
          htmlFor="ew"
          error={err.password}
          hint="Minimal 8 karakter."
        >
          <input
            id="ew"
            type="password"
            autoComplete="new-password"
            className="input"
            value={f.password}
            onChange={set('password')}
          />
        </Field>
        <Button type="submit" variant="primary" icon={Save} loading={busy} className="w-full">
          Simpan
        </Button>
      </form>
    </Modal>
  );
}

function Employees() {
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const load = useCallback(() => get('/employees').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);
  async function toggle(e) {
    const off = e.isActive;
    const ok = await confirm({
      title: off ? `Nonaktifkan ${e.name}?` : `Aktifkan ${e.name}?`,
      message: off
        ? 'Karyawan tidak bisa masuk ke aplikasi dan tidak muncul di jadwal baru. Riwayat presensi dan gaji tetap tersimpan.'
        : 'Karyawan bisa masuk lagi ke aplikasi.',
      tone: off ? 'danger' : 'success',
      confirmLabel: off ? 'Ya, nonaktifkan' : 'Ya, aktifkan',
      icon: off ? PowerOff : Power,
    });
    if (!ok) return;
    try {
      await send('patch', `/employees/${e.id}/active`, { isActive: !e.isActive });
      toast.success(off ? 'Karyawan dinonaktifkan.' : 'Karyawan diaktifkan.');
      reload();
    } catch (x) {
      toast.error(errorMessage(x));
    }
  }
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setForm({})}
          className="w-full sm:w-auto"
        >
          Tambah karyawan
        </Button>
      </div>
      {!data.length ? (
        <EmptyState
          title="Belum ada karyawan"
          text="Tambahkan karyawan agar bisa dijadwalkan dan presensi."
        />
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {data.map((e) => (
              <li key={e.id}>
                <Card className={cx('!p-3.5', !e.isActive && 'opacity-70')}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{e.name}</p>
                      <p className="text-xs text-mute">
                        @{e.username}, {rupiah(e.dailyWage)}/hari
                      </p>
                    </div>
                    <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
                      {e.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ButtonLink to={`/owner/karyawan/${e.id}`} variant="view" size="sm" icon={Eye}>
                      Rincian
                    </ButtonLink>
                    <Button variant="edit" size="sm" icon={Pencil} onClick={() => setForm(e)}>
                      Ubah
                    </Button>
                    <Button
                      variant={e.isActive ? 'danger' : 'success'}
                      size="sm"
                      icon={e.isActive ? PowerOff : Power}
                      onClick={() => toggle(e)}
                    >
                      {e.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <Card className="hidden overflow-x-auto !p-0 md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-wash/60">
                  <th className="th">Nama</th>
                  <th className="th">Username</th>
                  <th className="th text-right">Gaji harian</th>
                  <th className="th">Status</th>
                  <th className="th">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((e) => (
                  <tr
                    key={e.id}
                    className={cx(
                      'row-hover border-b border-line last:border-0',
                      !e.isActive && 'opacity-60',
                    )}
                  >
                    <td className="p-3 font-semibold">
                      <Link to={`/owner/karyawan/${e.id}`} className="hover:underline">
                        {e.name}
                      </Link>
                    </td>
                    <td className="p-3 text-mute">@{e.username}</td>
                    <td className="num p-3 text-right">{rupiah(e.dailyWage)}</td>
                    <td className="p-3">
                      <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
                        {e.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <ButtonLink
                          to={`/owner/karyawan/${e.id}`}
                          variant="view"
                          size="sm"
                          icon={Eye}
                        >
                          Rincian
                        </ButtonLink>
                        <Button variant="edit" size="sm" icon={Pencil} onClick={() => setForm(e)}>
                          Ubah
                        </Button>
                        <Button
                          variant={e.isActive ? 'danger' : 'success'}
                          size="sm"
                          icon={e.isActive ? PowerOff : Power}
                          onClick={() => toggle(e)}
                        >
                          {e.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      {form && (
        <EmployeeForm emp={form.id ? form : null} onClose={() => setForm(null)} onDone={reload} />
      )}
    </>
  );
}

/* ---------------- Shift ---------------- */
function ShiftForm({ shift, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({
    name: shift?.name || '',
    startTime: shift?.startTime || '08:00',
    endTime: shift?.endTime || '16:00',
    crossesMidnight: shift?.crossesMidnight || false,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  async function submit(e) {
    e.preventDefault();
    setErr({});
    if (
      !(await confirm({
        title: shift ? 'Simpan perubahan shift?' : 'Tambah shift baru?',
        message: shift
          ? 'Perubahan jam berlaku untuk seluruh jadwal yang memakai shift ini, termasuk hitungan keterlambatan berikutnya.'
          : '',
        tone: 'primary',
        confirmLabel: 'Ya, simpan',
        icon: Save,
      }))
    )
      return;
    setBusy(true);
    try {
      await send(shift ? 'put' : 'post', shift ? `/shifts/${shift.id}` : '/shifts', f);
      toast.success('Shift disimpan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !(await confirm({
        title: `Hapus shift ${shift.name} permanen?`,
        message:
          'Hanya bisa jika shift belum pernah dipakai. Jika sudah punya riwayat, gunakan “Nonaktifkan”.',
        tone: 'danger',
        confirmLabel: 'Ya, hapus',
        icon: Trash2,
      }))
    )
      return;
    setBusy(true);
    try {
      await send('delete', `/shifts/${shift.id}`);
      toast.success('Shift dihapus.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={shift ? 'Ubah shift' : 'Tambah shift'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama shift" htmlFor="sn" error={err.name}>
          <input
            id="sn"
            className="input"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam mulai" htmlFor="ss" error={err.startTime}>
            <input
              id="ss"
              type="time"
              className="input"
              value={f.startTime}
              onChange={(e) => setF({ ...f, startTime: e.target.value })}
            />
          </Field>
          <Field
            label="Jam selesai"
            htmlFor="se"
            error={err.endTime}
            hint="Contoh shift malam: 01:00 + centang di bawah."
          >
            <input
              id="se"
              type="time"
              className="input"
              value={f.endTime}
              onChange={(e) => setF({ ...f, endTime: e.target.value })}
            />
          </Field>
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="h-5 w-5 accent-accent"
            checked={f.crossesMidnight}
            onChange={(e) => setF({ ...f, crossesMidnight: e.target.checked })}
          />
          Shift berakhir melewati tengah malam
        </label>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" icon={Save} loading={busy} className="flex-1">
            Simpan
          </Button>
          {shift && (
            <Button variant="danger" icon={Trash2} onClick={remove} disabled={busy}>
              Hapus
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Atur jadwal massal ---------------- */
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

function BulkSchedule({ emps, shifts, onClose, onDone }) {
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

function Schedule() {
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

export default function Staff() {
  const [tab, setTab] = useState('karyawan');
  return (
    <>
      <PageHeader title="Karyawan & Jadwal" subtitle="Data karyawan, shift, dan jadwal bulanan." />
      <div className="mb-4">
        <Segmented
          label="Bagian"
          value={tab}
          onChange={setTab}
          options={[
            ['karyawan', 'Karyawan'],
            ['jadwal', 'Jadwal shift'],
          ]}
        />
      </div>
      {tab === 'karyawan' ? <Employees /> : <Schedule />}
    </>
  );
}
