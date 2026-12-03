import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { Alert, Button, Card, EmptyState, ErrorState, Field, Modal, PageHeader, RequestStatusBadge, Spinner } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import { REQUEST_STATUS, REQUEST_TYPE, dateLabel, rupiah, todayWita } from '../../lib/format';

const empty = () => ({ type: 'izin', startDate: todayWita(), endDate: '', reason: '', amount: '' });

function NewRequest({ open, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState(empty());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr({});
    const body = { type: f.type, reason: f.reason };
    if (f.type === 'kasbon') body.amount = Number(f.amount) || 0;
    else { body.startDate = f.startDate; if (f.endDate) body.endDate = f.endDate; }
    try {
      await send('post', '/requests', body);
      toast.success('Pengajuan terkirim. Tunggu konfirmasi owner.'); setF(empty()); onDone(); onClose();
    } catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Ajukan baru">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Jenis pengajuan</legend>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(REQUEST_TYPE).map(([k, v]) => (
              <label key={k} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold ${f.type === k ? 'border-ink bg-ink text-white' : 'border-ink/30'}`}>
                <input type="radio" name="type" value={k} checked={f.type === k} onChange={set('type')} className="sr-only" />{v}
              </label>
            ))}
          </div>
        </fieldset>
        {f.type === 'kasbon' ? (
          <Field label="Nominal kasbon (Rp)" htmlFor="amt" error={err.amount} hint="Dipotong sekali penuh dari gaji.">
            <input id="amt" inputMode="numeric" type="number" min="1" className="input" value={f.amount} onChange={set('amount')} />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mulai" htmlFor="sd" error={err.startDate}><input id="sd" type="date" className="input" value={f.startDate} onChange={set('startDate')} /></Field>
            <Field label="Selesai" htmlFor="ed" error={err.endDate} hint="Kosongkan jika 1 hari."><input id="ed" type="date" className="input" value={f.endDate} min={f.startDate} onChange={set('endDate')} /></Field>
          </div>
        )}
        <Field label="Alasan" htmlFor="rs" error={err.reason}><textarea id="rs" rows={3} maxLength={300} className="input" value={f.reason} onChange={set('reason')} /></Field>
        <Button type="submit" variant="primary" loading={busy} className="w-full">Kirim pengajuan</Button>
      </form>
    </Modal>
  );
}

export default function Requests() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const load = useCallback(() => get('/requests').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);

  async function cancel(id) {
    setCancelling(id);
    try { await send('patch', `/requests/${id}/cancel`); toast.success('Pengajuan dibatalkan.'); await reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setCancelling(null); }
  }
  return (
    <>
      <PageHeader title="Pengajuan" subtitle="Izin, sakit, dan kasbon" actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden />Ajukan baru</Button>} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data.length ? (
        <EmptyState title="Belum ada pengajuan" text="Ketuk “Ajukan baru” untuk izin, sakit, atau kasbon." />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id}>
              <Card className="!p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{REQUEST_TYPE[r.type]}{r.type === 'kasbon' ? ` · ${rupiah(r.amount)}` : ''}</p>
                    {r.type !== 'kasbon' && <p className="text-sm text-mute">{dateLabel(r.startDate, false)}{r.endDate !== r.startDate ? ` – ${dateLabel(r.endDate, false)}` : ''}</p>}
                  </div>
                  <RequestStatusBadge status={r.status} labels={REQUEST_STATUS} />
                </div>
                <p className="mt-2 text-sm">{r.reason}</p>
                {r.decisionNote && <p className="mt-1 text-sm text-mute">Catatan owner: {r.decisionNote}</p>}
                {r.deductMonth && <p className="mt-1 text-sm text-mute">Dipotong dari gaji bulan {r.deductMonth}.</p>}
                {r.status === 'pending' && <Button variant="danger" className="mt-3" loading={cancelling === r.id} onClick={() => cancel(r.id)}>Batalkan</Button>}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <NewRequest open={open} onClose={() => setOpen(false)} onDone={reload} />
    </>
  );
}
