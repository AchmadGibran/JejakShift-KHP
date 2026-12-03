import { useCallback, useState } from 'react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Modal, MonthPicker, PageHeader, Spinner } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import { AI_REASON, currentMonth, dateLabel, timeWita, todayWita } from '../../lib/format';

function AiCell({ a }) {
  if (a.isSuspicious) {
    return (
      <div>
        <Badge tone="warn">Perlu ditinjau</Badge>
        <ul className="mt-1 list-disc pl-4 text-xs text-mute">{(a.aiReasons || []).map((r) => <li key={r}>{AI_REASON[r] || r}</li>)}</ul>
        {a.aiStatus !== 'ok' && <p className="mt-1 text-xs text-mute">Analisis AI belum tersedia.</p>}
      </div>
    );
  }
  if (a.source === 'manual') return <Badge tone="neutral">Dikoreksi owner</Badge>;
  return a.aiStatus === 'ok' ? <Badge tone="success">Wajar</Badge> : <Badge tone="neutral">Belum dianalisis</Badge>;
}

function ManualForm({ emps, init, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ userId: init?.userId || emps[0]?.id || '', workDate: init?.workDate || todayWita(), checkInTime: init?.inTime || '08:00', checkOutTime: init?.outTime || '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr({});
    try { await send('post', '/attendance/manual', { ...f, checkOutTime: f.checkOutTime || null }); toast.success('Presensi dikoreksi dan dicatat.'); onDone(); onClose(); }
    catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Koreksi presensi">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert tone="info">Dipakai bila karyawan lupa presensi atau ponselnya bermasalah. Koreksi memakai jadwal shift pada tanggal itu, ditandai “Dikoreksi owner”, dan alasannya tercatat.</Alert>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Karyawan" htmlFor="mu" error={err.userId}>
          <select id="mu" className="input" value={f.userId} onChange={set('userId')}>{emps.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        </Field>
        <Field label="Tanggal kerja" htmlFor="md" error={err.workDate}><input id="md" type="date" max={todayWita()} className="input" value={f.workDate} onChange={set('workDate')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam masuk (WITA)" htmlFor="mi" error={err.checkInTime}><input id="mi" type="time" className="input" value={f.checkInTime} onChange={set('checkInTime')} /></Field>
          <Field label="Jam keluar (opsional)" htmlFor="mo" error={err.checkOutTime} hint="Lewat tengah malam? Isi jam 00:10 dst."><input id="mo" type="time" className="input" value={f.checkOutTime} onChange={set('checkOutTime')} /></Field>
        </div>
        <Field label="Alasan koreksi" htmlFor="mn" error={err.note}><textarea id="mn" rows={2} maxLength={300} className="input" value={f.note} onChange={set('note')} /></Field>
        <Button type="submit" variant="primary" loading={busy} className="w-full">Simpan koreksi</Button>
      </form>
    </Modal>
  );
}

export default function Attendance() {
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [employeeId, setEmployeeId] = useState('');
  const [onlyReview, setOnlyReview] = useState(false);
  const [busy, setBusy] = useState('');
  const [manual, setManual] = useState(null);
  const load = useCallback(async () => {
    const [att, emp] = await Promise.all([get('/attendance', { month, ...(employeeId ? { employeeId } : {}) }), get('/employees')]);
    return { rows: att.data, emps: emp.data };
  }, [month, employeeId]);
  const { data, error, loading, reload } = useAsync(load);

  async function act(id, key, fn) {
    setBusy(`${id}${key}`);
    try { await fn(); await reload(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  }
  const review = (a, v) => act(a.id, v, async () => { await send('patch', `/attendance/${a.id}/review`, { review: v }); toast.success(v === 'valid' ? 'Ditandai valid.' : 'Ditandai tidak valid.'); });
  const reanalyze = (a) => act(a.id, 'ai', async () => {
    const { data: d } = await send('post', `/attendance/${a.id}/analyze`);
    d.ai.status === 'ok' ? toast.success('Analisis ulang selesai.') : toast.info(d.ai.message);
  });

  const today = todayWita();
  const rows = (data?.rows || []).filter((a) => !onlyReview || (a.isSuspicious && !a.ownerReview));
  const activeEmps = (data?.emps || []).filter((e) => e.isActive);
  return (
    <>
      <PageHeader title="Presensi" subtitle="Riwayat seluruh karyawan, penandaan mencurigakan, dan koreksi."
        actions={<><MonthPicker value={month} onChange={setMonth} />
          <select aria-label="Filter karyawan" className="input w-auto" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Semua karyawan</option>{(data?.emps || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <Button variant="dark" disabled={!activeEmps.length} onClick={() => setManual({})}>Koreksi presensi</Button></>} />
      <Alert tone="warn">Penandaan bersifat <strong>heuristik</strong> (akurasi lokasi, kecepatan perpindahan, waktu presensi, area kedai) — bukan deteksi fake GPS yang pasti. Keputusan akhir ada pada owner.</Alert>
      <label className="my-3 flex min-h-[44px] items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={onlyReview} onChange={(e) => setOnlyReview(e.target.checked)} />Hanya yang perlu ditinjau</label>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !rows.length ? (
        <EmptyState title="Tidak ada presensi" text="Ubah bulan atau filter untuk melihat data lain." />
      ) : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead><tr className="border-b border-line text-mute"><th className="p-3">Tanggal</th><th className="p-3">Karyawan</th><th className="p-3">Masuk – Keluar</th><th className="p-3">Telat</th><th className="p-3">Lokasi</th><th className="p-3">Analisis</th><th className="p-3">Tinjauan &amp; tindakan</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className="border-b border-line align-top last:border-0">
                <td className="p-3">{dateLabel(a.workDate)}<div className="text-xs text-mute">{a.shiftName}</div></td>
                <td className="p-3 font-medium">{a.employeeName}{a.source === 'manual' && <div><Badge>Manual</Badge></div>}</td>
                <td className="num p-3">{timeWita(a.checkInAt)} – {timeWita(a.checkOutAt)}{!a.checkOutAt && a.workDate < today && <div><Badge tone="warn">Belum presensi keluar</Badge></div>}</td>
                <td className="num p-3">{a.lateMinutes ? `${a.lateMinutes} mnt` : '—'}</td>
                <td className="p-3 text-xs">{a.hasLocation ? `±${Math.round(a.inAccuracyM)} m` : <Badge>Tanpa lokasi</Badge>}</td>
                <td className="p-3"><AiCell a={a} /></td>
                <td className="p-3">
                  {a.ownerReview && a.source !== 'manual' ? <Badge tone={a.ownerReview === 'valid' ? 'success' : 'danger'}>{a.ownerReview === 'valid' ? 'Valid' : 'Tidak valid'}</Badge> : null}
                  {a.source === 'manual' && a.reviewNote && <p className="max-w-[14rem] text-xs text-mute">Alasan: {a.reviewNote}</p>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {a.isSuspicious && <><Button variant="secondary" className="!min-h-[36px] !px-2 text-xs" loading={busy === `${a.id}valid`} onClick={() => review(a, 'valid')}>Valid</Button>
                      <Button variant="danger" className="!min-h-[36px] !px-2 text-xs" loading={busy === `${a.id}invalid`} onClick={() => review(a, 'invalid')}>Tidak valid</Button></>}
                    {a.aiStatus !== 'ok' && a.source !== 'manual' && <Button variant="ghost" className="!min-h-[36px] !px-2 text-xs" loading={busy === `${a.id}ai`} onClick={() => reanalyze(a)}>Analisis ulang</Button>}
                    <Button variant="ghost" className="!min-h-[36px] !px-2 text-xs" onClick={() => setManual({ userId: a.userId, workDate: a.workDate, inTime: timeWita(a.checkInAt), outTime: a.checkOutAt ? timeWita(a.checkOutAt) : '' })}>Koreksi</Button>
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
      {manual && <ManualForm emps={activeEmps} init={manual.userId ? manual : null} onClose={() => setManual(null)} onDone={reload} />}
    </>
  );
}
