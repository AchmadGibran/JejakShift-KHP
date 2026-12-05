import { useCallback, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Alert, Button, Card, EmptyState, ErrorState, Field, Modal, MonthPicker, PageHeader, RequestStatusBadge, Spinner, useConfirm } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import { REQUEST_STATUS, REQUEST_TYPE, currentMonth, dateLabel, rupiah } from '../../lib/format';

function Decision({ target, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [note, setNote] = useState('');
  const [dm, setDm] = useState(currentMonth());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!target) return null;
  const { req, decision } = target;
  const approve = decision === 'approved';

  async function submit() {
    setErr('');
    const what = `${req.employeeName} · ${REQUEST_TYPE[req.type]}${req.type === 'kasbon' ? ` ${rupiah(req.amount)}` : ''}`;
    const ok = await confirm({
      title: approve ? 'Setujui pengajuan ini?' : 'Tolak pengajuan ini?',
      message: `${what}\n${approve ? (req.type === 'kasbon' ? `Kasbon dipotong dari gaji bulan ${dm}.` : 'Karyawan tidak dipotong untuk tanggal pengajuan.') : (req.type === 'kasbon' ? 'Kasbon tidak dicairkan.' : 'Tanggal itu dihitung tidak hadir: potongan harian + penalti.')}\nKeputusan tidak bisa dibatalkan.`,
      tone: approve ? 'success' : 'danger', confirmLabel: approve ? 'Ya, setujui' : 'Ya, tolak', icon: approve ? Check : X,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await send('patch', `/requests/${req.id}/decision`, { decision, note, ...(req.type === 'kasbon' && approve ? { deductMonth: dm } : {}) });
      toast.success(approve ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.'); setNote(''); onDone(); onClose();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={approve ? 'Setujui pengajuan' : 'Tolak pengajuan'}>
      <div className="space-y-4">
        <p><strong>{req.employeeName}</strong> · {REQUEST_TYPE[req.type]}{req.type === 'kasbon' ? ` ${rupiah(req.amount)}` : ''}</p>
        {!approve && req.type === 'izin' && <Alert tone="warn">Izin yang ditolak dihitung sebagai tidak hadir: potongan harian ditambah penalti sesuai aturan.</Alert>}
        {err && <Alert>{err}</Alert>}
        {req.type === 'kasbon' && approve && (
          <Field label="Dipotong dari gaji bulan" htmlFor="dm" hint="Kasbon dipotong sekali penuh pada bulan ini."><MonthPicker value={dm} onChange={setDm} label="Bulan potong" /></Field>
        )}
        <Field label="Catatan (opsional)" htmlFor="nt"><textarea id="nt" rows={2} maxLength={300} className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Button variant={approve ? 'success' : 'dangerSolid'} icon={approve ? Check : X} loading={busy} onClick={submit} className="w-full">{approve ? 'Setujui' : 'Tolak'}</Button>
      </div>
    </Modal>
  );
}

export default function Confirmations() {
  const [status, setStatus] = useState('pending');
  const [target, setTarget] = useState(null);
  const load = useCallback(() => get('/requests', status ? { status } : {}).then((r) => r.data), [status]);
  const { data, error, loading, reload } = useAsync(load);
  return (
    <>
      <PageHeader title="Konfirmasi pengajuan" subtitle="Satu daftar untuk izin, sakit, dan kasbon."
        actions={<select aria-label="Filter status" className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Menunggu</option><option value="">Semua</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option>
        </select>} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data.length ? (
        <EmptyState title={status === 'pending' ? 'Tidak ada yang menunggu' : 'Tidak ada data'} text="Pengajuan karyawan akan muncul di sini." />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id}>
              <Card className="!p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{r.employeeName} <span className="font-medium text-mute">· {REQUEST_TYPE[r.type]}{r.type === 'kasbon' ? ` ${rupiah(r.amount)}` : ''}</span></p>
                    {r.type !== 'kasbon' && <p className="text-sm text-mute">{dateLabel(r.startDate)}{r.endDate !== r.startDate ? ` – ${dateLabel(r.endDate)}` : ''}</p>}
                  </div>
                  <RequestStatusBadge status={r.status} labels={REQUEST_STATUS} />
                </div>
                <p className="mt-2 text-sm">{r.reason}</p>
                {r.decisionNote && <p className="mt-1 text-sm text-mute">Catatan: {r.decisionNote}</p>}
                {r.deductMonth && <p className="mt-1 text-sm text-mute">Dipotong bulan {r.deductMonth}.</p>}
                {r.status === 'pending' && (
                  <div className="mt-3 flex gap-2">
                    <Button variant="success" icon={Check} onClick={() => setTarget({ req: r, decision: 'approved' })}>Setujui</Button>
                    <Button variant="danger" icon={X} onClick={() => setTarget({ req: r, decision: 'rejected' })}>Tolak</Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Decision target={target} onClose={() => setTarget(null)} onDone={reload} />
    </>
  );
}
