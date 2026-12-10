import { useCallback, useState } from 'react';
import { Eye, Info, Lock, Receipt, Unlock } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  MonthPicker,
  PageHeader,
  Spinner,
  useConfirm,
} from '../../components/ui';
import Slip from '../../components/Slip';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import { currentMonth, monthLabel, rupiah } from '../../lib/format';

function SlipModal({ employee, month, onClose }) {
  const load = useCallback(
    () => get(`/payroll/${employee.id}`, { month }).then((r) => r.data),
    [employee.id, month],
  );
  const { data, error, loading, reload } = useAsync(load);
  return (
    <Modal open onClose={onClose} title={`Slip ${employee.name}`} wide>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <Slip payroll={data} employeeName={employee.name} showDays />
      )}
    </Modal>
  );
}

const fines = (p) => p.totals.lateFines + p.totals.absenceDeductions + p.totals.absencePenalties;

export default function Payroll() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(currentMonth());
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => get('/payroll', { month }).then((r) => r.data), [month]);
  const { data, error, loading, reload } = useAsync(load);

  const locked = !!data?.length && data.every((p) => p.finalized);
  const ended = month < currentMonth();
  const ongoing = month === currentMonth();
  const netLabel = ended || locked ? 'Gaji bersih' : 'Proyeksi gaji bersih';
  const total = (data || [])
    .filter((p) => p.hasData)
    .reduce((sum, p) => sum + (p.netSalary || 0), 0);

  async function toggleLock() {
    const ok = await confirm({
      title: locked ? `Buka kunci gaji ${monthLabel(month)}?` : `Kunci gaji ${monthLabel(month)}?`,
      message: locked
        ? 'Angka akan dihitung ulang dari data terbaru.'
        : 'Angka dibekukan: perubahan aturan, jadwal, atau gaji harian tidak lagi mengubah slip bulan ini. Pastikan semua pengajuan dan koreksi sudah selesai.',
      tone: locked ? 'warn' : 'primary',
      confirmLabel: locked ? 'Ya, buka kunci' : 'Ya, kunci gaji',
      icon: locked ? Unlock : Lock,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await send('post', locked ? '/payroll/reopen' : '/payroll/finalize', { month });
      toast.success(locked ? 'Kunci gaji dibuka.' : `Gaji ${monthLabel(month)} dikunci.`);
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const lockButton =
    !locked && !ended ? null : locked ? (
      <Button variant="warn" icon={Unlock} loading={busy} onClick={toggleLock}>
        Buka kunci
      </Button>
    ) : (
      <Button
        variant="dark"
        icon={Lock}
        loading={busy}
        disabled={!data?.length}
        onClick={toggleLock}
      >
        Kunci gaji
      </Button>
    );

  return (
    <>
      <PageHeader
        title="Gaji"
        subtitle={monthLabel(month)}
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            {lockButton}
          </>
        }
      />
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data.length ? (
        <EmptyState title="Belum ada data" text="Belum ada karyawan atau jadwal untuk bulan ini." />
      ) : (
        <>
          {locked && (
            <Alert tone="success" icon={Lock} className="mb-3">
              Gaji bulan ini sudah dikunci. Angka tidak berubah lagi sampai kunci dibuka.
            </Alert>
          )}
          {!locked && ongoing && (
            <Alert tone="info" icon={Info} className="mb-3">
              Bulan berjalan: gaji bersih masih proyeksi (sisa hari dianggap hadir tepat waktu).
              Kunci gaji setelah bulan berakhir.
            </Alert>
          )}

          <div className="mb-3 flex items-baseline justify-between rounded-2xl bg-chrome px-4 py-3 text-white">
            <span className="text-sm text-white/70">
              Total {netLabel.toLowerCase()}, {data.filter((p) => p.hasData).length} orang
            </span>
            <span className="numeral text-2xl">{rupiah(total)}</span>
          </div>

          {/* Ponsel: kartu */}
          <ul className="space-y-2 xl:hidden">
            {data.map((p) => (
              <li key={p.employee.id}>
                <Card className="!p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{p.employee.name}</p>
                    <p className="num font-semibold">{p.hasData ? rupiah(p.netSalary) : '—'}</p>
                  </div>
                  {p.hasData ? (
                    <p className="mt-1 text-xs text-mute">
                      Hadir {p.summary.present + p.summary.late} hari, telat {p.summary.late}, alpa{' '}
                      {p.summary.absent + p.summary.rejectedLeave}. Potongan{' '}
                      {rupiah(p.totals.totalDeductions)}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-mute">Belum ada data bulan ini.</p>
                  )}
                  {p.warning && (
                    <Badge tone="warn" className="mt-2">
                      Potongan melebihi gaji
                    </Badge>
                  )}
                  {p.overLegalCap && (
                    <Badge tone="warn" className="mt-2">
                      Denda + kasbon di atas 50% upah
                    </Badge>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Receipt}
                      onClick={() => setSelected(p.employee)}
                    >
                      Slip
                    </Button>
                    <ButtonLink
                      to={`/owner/karyawan/${p.employee.id}?month=${month}`}
                      variant="view"
                      size="sm"
                      icon={Eye}
                    >
                      Rincian harian
                    </ButtonLink>
                  </div>
                </Card>
              </li>
            ))}
          </ul>

          {/* Desktop: tabel */}
          <Card className="hidden overflow-x-auto !p-0 xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-wash/60">
                  <th className="th">Karyawan</th>
                  <th className="th text-right">Hadir</th>
                  <th className="th text-right">Telat</th>
                  <th className="th text-right">Izin/Sakit</th>
                  <th className="th text-right">Alpa</th>
                  <th className="th text-right">Denda & potongan</th>
                  <th className="th text-right">Kasbon</th>
                  <th className="th text-right">{netLabel}</th>
                  <th className="th">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.employee.id} className="row-hover border-b border-line last:border-0">
                    <td className="p-3 font-semibold">
                      {p.employee.name}
                      {p.warning && (
                        <div>
                          <Badge tone="warn">Potongan melebihi gaji</Badge>
                        </div>
                      )}
                      {p.overLegalCap && (
                        <div title={p.legalCapNote}>
                          <Badge tone="warn">Denda + kasbon di atas 50% upah</Badge>
                        </div>
                      )}
                    </td>
                    {p.hasData ? (
                      <>
                        <td className="num p-3 text-right">{p.summary.present + p.summary.late}</td>
                        <td className="num p-3 text-right">{p.summary.late}</td>
                        <td className="num p-3 text-right">{p.summary.leave + p.summary.sick}</td>
                        <td className="num p-3 text-right">
                          {p.summary.absent + p.summary.rejectedLeave}
                        </td>
                        <td className="num p-3 text-right">{rupiah(fines(p))}</td>
                        <td className="num p-3 text-right">{rupiah(p.totals.kasbon)}</td>
                        <td className="num p-3 text-right font-bold">{rupiah(p.netSalary)}</td>
                      </>
                    ) : (
                      <td colSpan={7} className="p-3 text-mute">
                        Belum ada data bulan ini.
                      </td>
                    )}
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Receipt}
                          onClick={() => setSelected(p.employee)}
                        >
                          Slip
                        </Button>
                        <ButtonLink
                          to={`/owner/karyawan/${p.employee.id}?month=${month}`}
                          variant="view"
                          size="sm"
                          icon={Eye}
                        >
                          Rincian
                        </ButtonLink>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      {selected && (
        <SlipModal employee={selected} month={month} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
