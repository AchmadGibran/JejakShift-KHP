import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Lock, Receipt, Unlock } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Modal, MonthPicker, PageHeader, Spinner, useConfirm } from '../../components/ui';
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
  const confirm = useConfirm();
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
    if (!(await confirm({ title: locked ? 'Buka kunci gaji?' : 'Kunci gaji bulan ini?', message: msg, tone: locked ? 'warn' : 'danger', confirmLabel: locked ? 'Ya, buka kunci' : 'Ya, kunci gaji', icon: locked ? Unlock : Lock }))) return;
    setBusy(true);
    try { await send('post', locked ? '/payroll/reopen' : '/payroll/finalize', { month }); toast.success(locked ? 'Kunci dibuka.' : 'Gaji bulan ini dikunci.'); await reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Gaji" subtitle={`Ringkasan ${monthLabel(month)}`}
        actions={<><MonthPicker value={month} onChange={setMonth} />
          <Button variant={locked ? 'warn' : 'dark'} loading={busy} disabled={future || !data?.length} onClick={toggleLock}>
            {locked ? <Unlock className="h-4 w-4" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}{locked ? 'Buka kunci' : 'Kunci gaji bulan ini'}
          </Button></>} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data.length ? <EmptyState title="Belum ada data" text="Belum ada karyawan atau data untuk bulan ini." /> : (
        <>
          {locked && <Alert tone="success">Gaji bulan ini <strong>dikunci</strong> — angka tidak berubah walau aturan atau jadwal diubah. Pengajuan kasbon baru tidak bisa dipotongkan ke bulan ini.</Alert>}
          {!locked && future && <Alert tone="info">Bulan yang belum berjalan belum bisa dikunci.</Alert>}
          {month >= currentMonth() && !locked && <Alert tone="info">Bulan berjalan: gaji bersih adalah <strong>proyeksi</strong> (gaji harian × semua hari terjadwal − potongan yang sudah terjadi, dengan asumsi sisa hari dihadiri penuh). Final setelah bulan berakhir dan dikunci.</Alert>}
          {data.every((p) => !p.hasData) && <Alert tone="info">Belum ada data untuk bulan ini.</Alert>}
          <Card className="mt-3 overflow-x-auto !p-0">
            <table className="w-full min-w-[58rem] text-left text-sm">
              <thead><tr className="border-b border-line bg-wash/60 text-mute"><th className="th">Karyawan</th><th className="p-3 text-right">Hadir</th><th className="p-3 text-right">Telat</th><th className="p-3 text-right">Izin/Sakit</th><th className="p-3 text-right">Alpa</th><th className="p-3 text-right">Denda</th><th className="p-3 text-right">Kasbon</th><th className="th text-right">{month >= currentMonth() ? 'Proyeksi gaji bersih' : 'Gaji bersih'}</th><th className="th text-right">Aksi</th></tr></thead>
              <tbody>{data.map((p) => (
                <tr key={p.employee.id} tabIndex={0} role="button" onClick={() => setSel(p.employee)} onKeyDown={(e) => e.key === 'Enter' && setSel(p.employee)} className="row-hover cursor-pointer border-b border-line/70 last:border-0">
                  <td className="p-3 font-semibold">{p.employee.name}{p.warning && <span className="ml-2"><Badge tone="warn">Potongan melebihi gaji</Badge></span>}</td>
                  {p.hasData ? <>
                    <td className="num p-3 text-right">{p.summary.present}</td><td className="num p-3 text-right">{p.summary.late}</td><td className="num p-3 text-right">{p.summary.leave + p.summary.sick}</td>
                    <td className="num p-3 text-right">{p.summary.absent + p.summary.rejectedLeave}</td>
                    <td className="num p-3 text-right">{rupiah(p.totals.lateFines + p.totals.absenceDeductions + p.totals.absencePenalties)}</td>
                    <td className="num p-3 text-right">{rupiah(p.totals.kasbon)}</td><td className="num p-3 text-right font-bold">{rupiah(p.netSalary)}</td>
                  </> : <td colSpan={7} className="p-3 text-mute">Belum ada data untuk bulan ini.</td>}
                  <td className="p-3" onClick={(e) => e.stopPropagation()}><div className="flex justify-end gap-2"><Button variant="secondary" size="sm" icon={Receipt} onClick={() => setSel(p.employee)}>Slip</Button><Link to={`/owner/karyawan/${p.employee.id}?month=${month}`} className="inline-flex min-h-[36px] items-center gap-2 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-dark transition hover:bg-accent hover:text-on-accent"><Eye className="h-4 w-4" aria-hidden />Rincian</Link></div></td>
                </tr>
              ))}</tbody>
            </table>
          </Card>
          <p className="mt-3 text-xs text-mute">Klik baris untuk slip yang bisa dicetak, atau “Rincian” untuk tabel harian yang bisa dikoreksi. Angka berasal dari DATA CONTOH dan aturan di Pengaturan Aturan.</p>
        </>
      )}
      {sel && <Detail id={sel.id} name={sel.name} month={month} onClose={() => setSel(null)} />}
    </>
  );
}
