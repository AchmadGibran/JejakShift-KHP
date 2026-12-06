import { useCallback, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  MonthPicker,
  PageHeader,
  RequestStatusBadge,
  Segmented,
  Spinner,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import {
  REQUEST_STATUS,
  REQUEST_TYPE,
  currentMonth,
  dateLabel,
  monthLabel,
  rupiah,
} from '../../lib/format';

/** Akibat keputusan terhadap gaji, dijelaskan sebelum owner menekan tombol. */
function consequence(type, approve, month) {
  if (type === 'kasbon')
    return approve
      ? `Kasbon dipotong sekali penuh dari gaji ${monthLabel(month)}.`
      : 'Kasbon tidak dicairkan.';
  return approve
    ? 'Tanggal itu dihitung tidak masuk berizin: potong 1 hari gaji, tanpa denda.'
    : 'Tanggal itu dihitung alpa: potong 1 hari gaji + denda alpa.';
}

const describe = (r) =>
  `${REQUEST_TYPE[r.type]}${r.type === 'kasbon' ? ` ${rupiah(r.amount)}` : ''}`;
const period = (r) =>
  `${dateLabel(r.startDate)}${r.endDate !== r.startDate ? ` – ${dateLabel(r.endDate)}` : ''}`;

function Decision({ target, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [note, setNote] = useState('');
  const [deductMonth, setDeductMonth] = useState(currentMonth());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { req, decision } = target;
  const approve = decision === 'approved';

  async function submit() {
    setErr('');
    const ok = await confirm({
      title: approve ? 'Setujui pengajuan ini?' : 'Tolak pengajuan ini?',
      message: `${req.employeeName}, ${describe(req)}\n${consequence(req.type, approve, deductMonth)}\nKeputusan tidak bisa diubah setelah disimpan.`,
      tone: approve ? 'success' : 'danger',
      confirmLabel: approve ? 'Ya, setujui' : 'Ya, tolak',
      icon: approve ? Check : X,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await send('patch', `/requests/${req.id}/decision`, {
        decision,
        note,
        ...(req.type === 'kasbon' && approve ? { deductMonth } : {}),
      });
      toast.success(approve ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.');
      onDone();
      onClose();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={approve ? 'Setujui pengajuan' : 'Tolak pengajuan'}>
      <div className="space-y-4">
        <div className="rounded-xl bg-wash p-3">
          <p className="font-semibold">{req.employeeName}</p>
          <p className="text-sm">
            {describe(req)}
            {req.type !== 'kasbon' && `, ${period(req)}`}
          </p>
          <p className="mt-1 text-sm text-mute">“{req.reason}”</p>
        </div>
        {err && <Alert>{err}</Alert>}
        {req.type === 'kasbon' && approve && (
          <Field label="Dipotong dari gaji bulan" htmlFor="dm">
            <MonthPicker value={deductMonth} onChange={setDeductMonth} label="Bulan potong" />
          </Field>
        )}
        <Alert tone={approve ? 'info' : 'warn'}>
          {consequence(req.type, approve, deductMonth)}
        </Alert>
        <Field label="Catatan untuk karyawan (opsional)" htmlFor="nt">
          <textarea
            id="nt"
            rows={2}
            maxLength={300}
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <Button
          variant={approve ? 'success' : 'dangerSolid'}
          icon={approve ? Check : X}
          loading={busy}
          onClick={submit}
          className="w-full"
        >
          {approve ? 'Setujui' : 'Tolak'}
        </Button>
      </div>
    </Modal>
  );
}

const FILTERS = [
  ['pending', 'Menunggu'],
  ['approved', 'Disetujui'],
  ['rejected', 'Ditolak'],
  ['', 'Semua'],
];

export default function Confirmations() {
  const [status, setStatus] = useState('pending');
  const [target, setTarget] = useState(null);
  const load = useCallback(
    () => get('/requests', status ? { status } : {}).then((r) => r.data),
    [status],
  );
  const { data, error, loading, reload } = useAsync(load);
  return (
    <>
      <PageHeader title="Konfirmasi" subtitle="Izin, sakit, dan kasbon dari karyawan." />
      <div className="mb-4 overflow-x-auto">
        <Segmented label="Filter status" value={status} onChange={setStatus} options={FILTERS} />
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data.length ? (
        <EmptyState
          title={status === 'pending' ? 'Semua pengajuan sudah diputuskan' : 'Tidak ada pengajuan'}
          text="Pengajuan baru dari karyawan akan muncul di sini."
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.map((r) => (
            <li key={r.id}>
              <Card className="flex h-full flex-col !p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{r.employeeName}</p>
                    <p className="text-sm">{describe(r)}</p>
                    {r.type !== 'kasbon' && <p className="text-sm text-mute">{period(r)}</p>}
                  </div>
                  <RequestStatusBadge status={r.status} labels={REQUEST_STATUS} />
                </div>
                <p className="mt-2 rounded-xl bg-wash px-3 py-2 text-sm">{r.reason}</p>
                {r.decisionNote && (
                  <p className="mt-2 text-sm text-mute">Catatan: {r.decisionNote}</p>
                )}
                {r.deductMonth && (
                  <p className="mt-1 text-sm text-mute">
                    Dipotong dari gaji {monthLabel(r.deductMonth)}.
                  </p>
                )}
                {r.status === 'pending' && (
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                    <Button
                      variant="success"
                      icon={Check}
                      onClick={() => setTarget({ req: r, decision: 'approved' })}
                    >
                      Setujui
                    </Button>
                    <Button
                      variant="danger"
                      icon={X}
                      onClick={() => setTarget({ req: r, decision: 'rejected' })}
                    >
                      Tolak
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {target && <Decision target={target} onClose={() => setTarget(null)} onDone={reload} />}
    </>
  );
}
