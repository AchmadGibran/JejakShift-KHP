import { useCallback, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Modal, MonthPicker, PageHeader, Spinner } from '../../components/ui';
import Slip from '../../components/Slip';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, get, send } from '../../lib/api';
import { currentMonth, monthLabel, rupiah } from '../../lib/format';

function Detail({ id, name, month, onClose }) {
  const load = useCallback(() => get(`/payroll/${id}`, { month }).then((r) => r.data), [id, month]);
  const { data, error, loading, reload } = useAsync(load);
  return (
    <Modal open onClose={onClose} title={`Slip — ${name}`} wide>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : <Slip payroll={data} employeeName={name} showDays />}
    </Modal>
  );
}

export default function Payroll() {
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => get('/payroll', { month }).then((r) => r.data), [month]);
  const { data, error, loading, reload } = useAsync(load);
  const locked = !!data?.length && data.every((p) => p.finalized);
  const future = month > currentMonth();

  async function toggleLock() {
    const msg = locked
      ? `Buka kunci gaji ${monthLabel(month)}? Angka akan dihitung ulang dari data terbaru.`
      : `Kunci gaji ${monthLabel(month)}? Angka dibekukan dan tidak berubah walau aturan, jadwal, atau gaji pokok diubah. Pastikan semua pengajuan dan koreksi presensi sudah selesai.`;
    if (!window.confirm(msg)) return;
    setBusy(true);
    try { await send('post', locked ? '/payroll/reopen' : '/payroll/finalize', { month }); toast.success(locked ? 'Kunci dibuka.' : 'Gaji bulan ini dikunci.'); await reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Gaji" subtitle={`Ringkasan ${monthLabel(month)}`}
        actions={<><MonthPicker value={month} onChange={setMonth} />
          <Button variant={locked ? 'secondary' : 'dark'} loading={busy} disabled={future || !data?.length} onClick={toggleLock}>
            {locked ? <Unlock className="h-4 w-4" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}{locked ? 'Buka kunci' : 'Kunci gaji bulan ini'}
          </Button></>} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data.length ? <EmptyState title="Belum ada data" text="Belum ada karyawan atau data untuk bulan ini." /> : (
        <>
          {locked && <Alert tone="success">Gaji bulan ini <strong>dikunci</strong> — angka tidak berubah walau aturan atau jadwal diubah. Pengajuan kasbon baru tidak bisa dipotongkan ke bulan ini.</Alert>}
          {!locked && future && <Alert tone="info">Bulan yang belum berjalan belum bisa dikunci.</Alert>}
          {data.every((p) => !p.hasData) && <Alert tone="info">Belum ada data untuk bulan ini.</Alert>}
          <Card className="mt-3 overflow-x-auto !p-0">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead><tr className="border-b border-line text-mute"><th className="p-3">Karyawan</th><th className="p-3 text-right">Hadir</th><th className="p-3 text-right">Telat</th><th className="p-3 text-right">Izin/Sakit</th><th className="p-3 text-right">Alpa</th><th className="p-3 text-right">Denda</th><th className="p-3 text-right">Kasbon</th><th className="p-3 text-right">Gaji bersih</th></tr></thead>
              <tbody>{data.map((p) => (
                <tr key={p.employee.id} tabIndex={0} role="button" onClick={() => setSel(p.employee)} onKeyDown={(e) => e.key === 'Enter' && setSel(p.employee)} className="cursor-pointer border-b border-line last:border-0 hover:bg-wash">
                  <td className="p-3 font-semibold">{p.employee.name}{p.warning && <span className="ml-2"><Badge tone="warn">Potongan melebihi gaji</Badge></span>}</td>
                  {p.hasData ? <>
                    <td className="num p-3 text-right">{p.summary.present}</td><td className="num p-3 text-right">{p.summary.late}</td><td className="num p-3 text-right">{p.summary.leave + p.summary.sick}</td>
                    <td className="num p-3 text-right">{p.summary.absent + p.summary.rejectedLeave}</td>
                    <td className="num p-3 text-right">{rupiah(p.totals.lateFines + p.totals.absenceDeductions + p.totals.rejectedLeavePenalties)}</td>
                    <td className="num p-3 text-right">{rupiah(p.totals.kasbon)}</td><td className="num p-3 text-right font-bold">{rupiah(p.netSalary)}</td>
                  </> : <td colSpan={7} className="p-3 text-mute">Belum ada data untuk bulan ini.</td>}
                </tr>
              ))}</tbody>
            </table>
          </Card>
          <p className="mt-3 text-xs text-mute">Klik baris untuk melihat rincian harian dan slip yang bisa dicetak. Angka berasal dari DATA CONTOH dan aturan di Pengaturan Aturan.</p>
        </>
      )}
      {sel && <Detail id={sel.id} name={sel.name} month={month} onClose={() => setSel(null)} />}
    </>
  );
}
