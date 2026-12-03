import { useCallback, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Modal, MonthPicker, PageHeader, Spinner, cx } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import { currentMonth, dayNumber, rupiah, weekdayShort } from '../../lib/format';

function EmployeeForm({ emp, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: emp?.name || '', username: emp?.username || '', dailyWage: emp?.dailyWage ?? '', phone: emp?.phone || '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr({});
    const body = { name: f.name, dailyWage: Number(f.dailyWage), phone: f.phone };
    if (f.password) body.password = f.password;
    try {
      if (emp) await send('put', `/employees/${emp.id}`, body);
      else await send('post', '/employees', { ...body, username: f.username });
      toast.success(emp ? 'Data karyawan disimpan.' : 'Karyawan ditambahkan.'); onDone(); onClose();
    } catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={emp ? 'Ubah karyawan' : 'Tambah karyawan'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama" htmlFor="en" error={err.name}><input id="en" className="input" value={f.name} onChange={set('name')} /></Field>
        <Field label="Username" htmlFor="eu" error={err.username} hint="Huruf kecil, angka, titik, strip."><input id="eu" className="input" value={f.username} onChange={set('username')} disabled={!!emp} autoCapitalize="none" /></Field>
        <Field label="Gaji harian (Rp)" htmlFor="eg" error={err.dailyWage} hint="Gaji bulan = gaji harian × jumlah hari terjadwal."><input id="eg" type="number" min="0" className="input" value={f.dailyWage} onChange={set('dailyWage')} /></Field>
        <Field label="Telepon (opsional)" htmlFor="ep" error={err.phone}><input id="ep" className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label={emp ? 'Kata sandi baru (kosongkan jika tidak diganti)' : 'Kata sandi'} htmlFor="ew" error={err.password} hint="Minimal 8 karakter."><input id="ew" type="password" autoComplete="new-password" className="input" value={f.password} onChange={set('password')} /></Field>
        <Button type="submit" variant="primary" loading={busy} className="w-full">Simpan</Button>
      </form>
    </Modal>
  );
}

function Employees() {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const load = useCallback(() => get('/employees').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);
  async function toggle(e) {
    try { await send('patch', `/employees/${e.id}/active`, { isActive: !e.isActive }); toast.success(e.isActive ? 'Karyawan dinonaktifkan.' : 'Karyawan diaktifkan.'); reload(); }
    catch (x) { toast.error(errorMessage(x)); }
  }
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <div className="mb-3 flex justify-end"><Button variant="primary" onClick={() => setForm({})}><Plus className="h-4 w-4" aria-hidden />Tambah karyawan</Button></div>
      {!data.length ? <EmptyState title="Belum ada karyawan" /> : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-line text-mute"><th className="p-3">Nama</th><th className="p-3">Username</th><th className="p-3 text-right">Gaji harian</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
            <tbody>{data.map((e) => (
              <tr key={e.id} className="border-b border-line last:border-0">
                <td className="p-3 font-semibold">{e.name}</td><td className="p-3">{e.username}</td><td className="num p-3 text-right">{rupiah(e.dailyWage)}</td>
                <td className="p-3"><Badge tone={e.isActive ? 'success' : 'neutral'}>{e.isActive ? 'Aktif' : 'Nonaktif'}</Badge></td>
                <td className="p-3"><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(e)}>Ubah</Button><Button variant="ghost" onClick={() => toggle(e)}>{e.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button></div></td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
      {form && <EmployeeForm emp={form.id ? form : null} onClose={() => setForm(null)} onDone={reload} />}
    </>
  );
}

function ShiftForm({ shift, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: shift?.name || '', startTime: shift?.startTime || '08:00', endTime: shift?.endTime || '16:00', crossesMidnight: shift?.crossesMidnight || false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr({});
    try { await send(shift ? 'put' : 'post', shift ? `/shifts/${shift.id}` : '/shifts', f); toast.success('Shift disimpan.'); onDone(); onClose(); }
    catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await send('delete', `/shifts/${shift.id}`); toast.success('Shift dihapus.'); onDone(); onClose(); } catch (x) { setErr({ form: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={shift ? 'Ubah shift' : 'Tambah shift'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama shift" htmlFor="sn" error={err.name}><input id="sn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam mulai" htmlFor="ss" error={err.startTime}><input id="ss" type="time" className="input" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field>
          <Field label="Jam selesai" htmlFor="se" error={err.endTime} hint="Ketik 23:59 jika sampai tengah malam."><input id="se" type="time" className="input" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={f.crossesMidnight} onChange={(e) => setF({ ...f, crossesMidnight: e.target.checked })} />Shift berakhir melewati tengah malam</label>
        <div className="flex gap-2"><Button type="submit" variant="primary" loading={busy} className="flex-1">Simpan</Button>{shift && <Button variant="danger" onClick={remove} disabled={busy}>Hapus</Button>}</div>
      </form>
    </Modal>
  );
}

function Schedule() {
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [shiftForm, setShiftForm] = useState(null);
  const load = useCallback(async () => {
    const [e, s, sc] = await Promise.all([get('/employees'), get('/shifts'), get('/schedules', { month })]);
    return { emps: e.data.filter((x) => x.isActive), shifts: s.data, sch: sc.data };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  const days = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  }, [month]);
  const base = useMemo(() => Object.fromEntries((data?.sch || []).map((s) => [`${s.userId}|${s.date}`, s.shiftId])), [data]);
  const value = (u, d) => (`${u}|${d}` in edits ? edits[`${u}|${d}`] : base[`${u}|${d}`] || '');
  const dirty = Object.keys(edits).length;

  async function save() {
    setSaving(true);
    const body = Object.entries(edits).map(([k, v]) => { const [userId, date] = k.split('|'); return { userId, date, shiftId: v || null }; });
    try { await send('put', '/schedules', body); toast.success('Jadwal disimpan.'); setEdits({}); await reload(); }
    catch (x) { toast.error(errorMessage(x)); } finally { setSaving(false); }
  }
  const change = (u, d, v) => setEdits((e) => { const n = { ...e }; if ((base[`${u}|${d}`] || '') === v) delete n[`${u}|${d}`]; else n[`${u}|${d}`] = v; return n; });

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const initial = (id) => data.shifts.find((s) => s.id === id)?.name?.[0] || '';
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <MonthPicker value={month} onChange={(m) => { setMonth(m); setEdits({}); }} />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShiftForm({})}>Tambah shift</Button>
          <Button variant="primary" loading={saving} disabled={!dirty} onClick={save}>Simpan perubahan{dirty ? ` (${dirty})` : ''}</Button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">{data.shifts.map((s) => <button key={s.id} onClick={() => setShiftForm(s)} className="min-h-[44px] rounded-lg border border-ink/30 bg-white px-3 hover:bg-wash"><strong>{s.name[0]}</strong> = {s.name} {s.startTime}–{s.endTime}</button>)}</div>
      {!data.emps.length ? <EmptyState title="Belum ada karyawan aktif" /> : (
        <Card className="overflow-x-auto !p-0">
          <table className="border-collapse text-xs">
            <thead><tr><th className="sticky left-0 z-10 min-w-[7rem] bg-white p-2 text-left">Karyawan</th>{days.map((d) => <th key={d} className={cx('min-w-[3.25rem] p-1 text-center font-semibold', weekdayShort(d) === 'Min' && 'bg-wash')}><div>{dayNumber(d)}</div><div className="font-normal text-mute">{weekdayShort(d)}</div></th>)}</tr></thead>
            <tbody>{data.emps.map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className="sticky left-0 z-10 bg-white p-2 font-semibold">{u.name}</td>
                {days.map((d) => (
                  <td key={d} className={cx('p-0.5', `${u.id}|${d}` in edits && 'bg-warn-soft')}>
                    <select aria-label={`${u.name} tanggal ${d}`} className="h-9 w-full rounded border border-line bg-white text-center" value={value(u.id, d)} onChange={(e) => change(u.id, d, e.target.value)}>
                      <option value="">–</option>{data.shifts.map((s) => <option key={s.id} value={s.id}>{initial(s.id)}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
      {shiftForm && <ShiftForm shift={shiftForm.id ? shiftForm : null} onClose={() => setShiftForm(null)} onDone={reload} />}
    </>
  );
}

export default function Staff() {
  const [tab, setTab] = useState('karyawan');
  return (
    <>
      <PageHeader title="Karyawan & Jadwal" />
      <div role="tablist" className="mb-4 inline-flex rounded-lg border border-ink p-1">
        {[['karyawan', 'Karyawan'], ['jadwal', 'Jadwal shift']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('min-h-[44px] rounded-md px-4 text-sm font-semibold', tab === k ? 'bg-ink text-white' : '')}>{l}</button>
        ))}
      </div>
      {tab === 'karyawan' ? <Employees /> : <Schedule />}
    </>
  );
}
