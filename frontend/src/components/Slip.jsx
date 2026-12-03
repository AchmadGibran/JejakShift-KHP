import { Printer } from 'lucide-react';
import { Badge, Button, EmptyState } from './ui';
import { DAY_STATUS, monthLabel, rupiah, dateLabel } from '../lib/format';
import { useMeta } from '../lib/contexts';

const Row = ({ label, value, strong, minus }) => (
  <div
    className={`flex justify-between gap-4 py-1.5 ${strong ? 'border-t border-ink font-bold' : ''}`}
  >
    <span>{label}</span>
    <span className="num">
      {minus && value > 0 ? '− ' : ''}
      {rupiah(value)}
    </span>
  </div>
);

/** Slip gaji bulanan; tampil rapi di layar dan saat dicetak (CSS print). */
export default function Slip({ payroll, employeeName, showDays = false }) {
  const { demo } = useMeta();
  if (!payroll?.hasData) {
    return (
      <EmptyState
        title="Belum ada data untuk bulan ini"
        text="Slip akan muncul setelah ada jadwal atau presensi pada bulan tersebut."
      />
    );
  }
  const { summary: s, totals: t } = payroll;
  return (
    <div>
      <div className="no-print mb-3 flex justify-end">
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden />
          Cetak / Simpan PDF
        </Button>
      </div>
      <article className="print-area rounded-xl border border-line bg-white p-5 text-sm sm:p-8">
        <header className="flex items-start justify-between gap-3 border-b-2 border-ink pb-3">
          <div>
            <p className="text-xl font-extrabold">Kedai Hitam Putih</p>
            <p className="text-mute">Slip Gaji — {monthLabel(payroll.month)}</p>
          </div>
          <div className="flex gap-2">
            {payroll.finalized && <Badge tone="success">Final</Badge>}
            {demo && <Badge tone="dark">DATA CONTOH</Badge>}
          </div>
        </header>
        <p className="mt-3">
          <span className="text-mute">Nama karyawan: </span>
          <strong>{employeeName}</strong>
        </p>

        <h3 className="mt-5 font-bold">Pendapatan</h3>
        <Row
          label={`Gaji pokok (${rupiah(payroll.dailyWage)} × ${s.scheduledDays} hari)`}
          value={payroll.grossPay}
        />

        <h3 className="mt-4 font-bold">Potongan</h3>
        <Row label={`Denda keterlambatan (${s.late} hari)`} value={t.lateFines} minus />
        <Row
          label={`Potongan alpa / izin ditolak (${s.absent + s.rejectedLeave} hari)`}
          value={t.absenceDeductions}
          minus
        />
        <Row label="Tambahan potongan izin ditolak" value={t.rejectedLeavePenalties} minus />
        <Row label="Kasbon bulan ini" value={t.kasbon} minus />
        <Row label="Total potongan" value={t.totalDeductions} strong />
        <div className="mt-2 flex justify-between gap-4 rounded-lg bg-ink px-3 py-3 text-base font-extrabold text-white">
          <span>Gaji bersih</span>
          <span className="num">{rupiah(payroll.netSalary)}</span>
        </div>
        {payroll.warning && (
          <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 font-semibold text-warn">
            {payroll.warning} Selisih {rupiah(payroll.shortfall)} tidak terbayar.
          </p>
        )}

        <h3 className="mt-5 font-bold">Rekap kehadiran</h3>
        <p className="mt-1 text-mute">
          Terjadwal {s.scheduledDays} hari · Hadir {s.present} · Terlambat {s.late} · Izin {s.leave}{' '}
          · Sakit {s.sick} · Alpa {s.absent} · Izin ditolak {s.rejectedLeave}
          {s.pendingRequest ? ` · Menunggu keputusan ${s.pendingRequest}` : ''}
        </p>
        {showDays && (
          <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-line print:max-h-none">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-wash">
                <tr>
                  <th className="p-2">Tanggal</th>
                  <th className="p-2">Status</th>
                  <th className="p-2 text-right">Telat (mnt)</th>
                  <th className="p-2 text-right">Potongan</th>
                </tr>
              </thead>
              <tbody>
                {payroll.days.map((d) => (
                  <tr key={d.date} className="border-t border-line">
                    <td className="p-2">{dateLabel(d.date)}</td>
                    <td className="p-2">{DAY_STATUS[d.status]}</td>
                    <td className="num p-2 text-right">{d.lateMinutes || '—'}</td>
                    <td className="num p-2 text-right">
                      {d.fine + d.deduction + d.penalty
                        ? rupiah(d.fine + d.deduction + d.penalty)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {demo && (
          <p className="mt-5 text-xs text-mute">
            Dokumen ini dibuat dari DATA CONTOH untuk demonstrasi prototype, bukan slip gaji
            sebenarnya.
          </p>
        )}
      </article>
    </div>
  );
}
