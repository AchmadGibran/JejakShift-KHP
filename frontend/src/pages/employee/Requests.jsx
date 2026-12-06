import { useCallback, useEffect, useState } from 'react';
import { Ban, Plus, Send, Wallet } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  PageHeader,
  RequestStatusBadge,
  Spinner,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import {
  REQUEST_STATUS,
  REQUEST_TYPE,
  dateLabel,
  monthLabel,
  rupiah,
  todayWita,
} from '../../lib/format';

const empty = () => ({ type: 'izin', startDate: todayWita(), endDate: '', reason: '', amount: '' });

function NewRequest({ open, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [limit, setLimit] = useState(null);
  const [f, setF] = useState(empty());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => {
    if (open)
      get('/requests/kasbon-limit')
        .then((r) => setLimit(r.data))
        .catch(() => setLimit(null));
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    setErr({});
    const what =
      f.type === 'kasbon'
        ? `kasbon ${rupiah(Number(f.amount) || 0)}`
        : `${REQUEST_TYPE[f.type].toLowerCase()} mulai ${dateLabel(f.startDate, false)}`;
    if (
      !(await confirm({
        title: 'Kirim pengajuan?',
        message: `Pengajuan ${what} dikirim ke owner. Selama masih menunggu, pengajuan bisa dibatalkan tetapi tidak bisa diubah.`,
        tone: 'primary',
        confirmLabel: 'Ya, kirim',
        icon: Send,
      }))
    )
      return;
    setBusy(true);
    const body = { type: f.type, reason: f.reason };
    if (f.type === 'kasbon') body.amount = Number(f.amount) || 0;
    else {
      body.startDate = f.startDate;
      if (f.endDate) body.endDate = f.endDate;
    }
    try {
      await send('post', '/requests', body);
      toast.success('Pengajuan terkirim. Tunggu konfirmasi owner.');
      setF(empty());
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Ajukan baru">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Jenis pengajuan</legend>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(REQUEST_TYPE).map(([k, v]) => (
              <label
                key={k}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition ${f.type === k ? 'border-ink bg-ink text-paper' : 'border-line bg-paper hover:border-ink/30'}`}
              >
                <input
                  type="radio"
                  name="type"
                  value={k}
                  checked={f.type === k}
                  onChange={set('type')}
                  className="sr-only"
                />
                {v}
              </label>
            ))}
          </div>
        </fieldset>
        {f.type === 'kasbon' && limit && (
          <Alert tone={limit.allowance > 0 ? 'success' : 'warn'}>
            <p className="flex items-center gap-2 font-semibold">
              <Wallet className="h-4 w-4" aria-hidden />
              Batas kasbon kamu saat ini: {rupiah(limit.allowance)}
            </p>
            <p className="mt-1 text-xs">
              {limit.presentDays} hari hadir × {rupiah(limit.dailyWage)}
              {limit.committed ? `, dikurangi kasbon aktif ${rupiah(limit.committed)}` : ''}.
            </p>
          </Alert>
        )}
        {f.type === 'kasbon' ? (
          <Field
            label="Nominal kasbon (Rp)"
            htmlFor="amt"
            error={err.amount}
            hint="Dipotong sekali penuh dari gaji setelah disetujui."
          >
            <input
              id="amt"
              inputMode="numeric"
              type="number"
              min="1"
              className="input"
              value={f.amount}
              onChange={set('amount')}
            />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mulai" htmlFor="sd" error={err.startDate}>
              <input
                id="sd"
                type="date"
                className="input"
                value={f.startDate}
                onChange={set('startDate')}
              />
            </Field>
            <Field label="Selesai" htmlFor="ed" error={err.endDate} hint="Kosongkan bila 1 hari.">
              <input
                id="ed"
                type="date"
                className="input"
                value={f.endDate}
                min={f.startDate}
                onChange={set('endDate')}
              />
            </Field>
          </div>
        )}
        <Field
          label="Alasan"
          htmlFor="rs"
          error={err.reason}
          hint={
            f.type === 'sakit'
              ? 'Sakit bisa diajukan sampai 7 hari ke belakang.'
              : f.type === 'izin'
                ? 'Izin diajukan untuk hari ini atau setelahnya.'
                : undefined
          }
        >
          <textarea
            id="rs"
            rows={3}
            maxLength={300}
            className="input"
            value={f.reason}
            onChange={set('reason')}
          />
        </Field>
        <Button type="submit" variant="primary" icon={Send} loading={busy} className="w-full">
          Kirim pengajuan
        </Button>
      </form>
    </Modal>
  );
}

export default function Requests() {
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const load = useCallback(() => get('/requests').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);

  async function cancel(id) {
    if (
      !(await confirm({
        title: 'Batalkan pengajuan?',
        message: 'Pengajuan ini tidak akan diproses owner.',
        tone: 'danger',
        confirmLabel: 'Ya, batalkan',
        icon: Ban,
      }))
    )
      return;
    setCancelling(id);
    try {
      await send('patch', `/requests/${id}/cancel`);
      toast.success('Pengajuan dibatalkan.');
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setCancelling(null);
    }
  }
  return (
    <>
      <PageHeader
        title="Pengajuan"
        subtitle="Izin, sakit, dan kasbon."
        actions={
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => setOpen(true)}
            className="w-full sm:w-auto"
          >
            Ajukan baru
          </Button>
        }
      />
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data.length ? (
        <EmptyState
          title="Belum ada pengajuan"
          text="Perlu izin, lapor sakit, atau kasbon? Ketuk Ajukan baru."
        />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id}>
              <Card className="!p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {REQUEST_TYPE[r.type]}
                      {r.type === 'kasbon' ? ` · ${rupiah(r.amount)}` : ''}
                    </p>
                    {r.type !== 'kasbon' && (
                      <p className="text-sm text-mute">
                        {dateLabel(r.startDate, false)}
                        {r.endDate !== r.startDate ? ` – ${dateLabel(r.endDate, false)}` : ''}
                      </p>
                    )}
                  </div>
                  <RequestStatusBadge status={r.status} labels={REQUEST_STATUS} />
                </div>
                <p className="mt-2 rounded-xl bg-wash px-3 py-2 text-sm">{r.reason}</p>
                {r.decisionNote && (
                  <p className="mt-1 text-sm text-mute">Catatan owner: {r.decisionNote}</p>
                )}
                {r.deductMonth && (
                  <p className="mt-1 text-sm text-mute">
                    Dipotong dari gaji {monthLabel(r.deductMonth)}.
                  </p>
                )}
                {r.status === 'pending' && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Ban}
                    className="mt-3"
                    loading={cancelling === r.id}
                    onClick={() => cancel(r.id)}
                  >
                    Batalkan
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <NewRequest open={open} onClose={() => setOpen(false)} onDone={reload} />
    </>
  );
}
