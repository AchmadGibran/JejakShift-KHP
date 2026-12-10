import { Printer } from 'lucide-react';
import { Badge, Button, EmptyState } from './ui';
import { DAY_STATUS, currentMonth, dateLabel, duration, monthLabel, rupiah } from '../lib/format';
import { useMeta } from '../lib/contexts';

const Row = ({ label, value, strong, minus }) => (
  <div
    className={`flex justify-between gap-4 py-1.5 ${strong ? 'border-t border-ink font-bold' : ''}`}
  >
    <span>{label}</span>
    <span className="num shrink-0 whitespace-nowrap">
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
  const offDays = s.absent + s.leave + s.sick + s.rejectedLeave;
  const ongoing = payroll.month >= currentMonth() && !payroll.finalized;
  return (
    <div>
      <div className="no-print mb-3 flex justify-end">
        <Button
          variant="secondary"
          icon={Printer}
          onClick={() => window.print()}
          className="w-full sm:w-auto"
        >
          Cetak / simpan PDF
        </Button>
      </div>
      <article className="print-area overflow-hidden rounded-2xl border border-line bg-paper p-5 text-sm sm:p-8">
        <header className="flex items-start justify-between gap-3 border-b-2 border-ink pb-3">
          <div>
            <p className="font-display text-xl">Kedai Hitam Putih</p>
            <p className="text-mute">Slip gaji {monthLabel(payroll.month)}</p>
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
          label={`Gaji (${rupiah(payroll.dailyWage)} × ${s.scheduledDays} hari terjadwal)`}
          value={payroll.grossPay}
        />

        <h3 className="mt-4 font-bold">Potongan</h3>
        {t.totalDeductions === 0 && <p className="py-1.5 text-mute">Tidak ada potongan.</p>}
        {t.lateFines > 0 && (
          <Row label={`Denda terlambat (${s.late} hari)`} value={t.lateFines} minus />
        )}
        {t.absenceDeductions > 0 && (
          <Row
            label={`Tidak masuk (${offDays} hari × ${rupiah(payroll.dailyWage)})`}
            value={t.absenceDeductions}
            minus
          />
        )}
        {t.absencePenalties > 0 && <Row label="Denda alpa" value={t.absencePenalties} minus />}
        {t.kasbon > 0 && <Row label="Kasbon" value={t.kasbon} minus />}
        <Row label="Total potongan" value={t.totalDeductions} strong />
        {payroll.kasbonItems?.length > 0 && (
          <div className="slip-section mt-3 rounded-lg border border-line p-3">
            <p className="font-semibold">Rincian kasbon</p>
            <ul className="mt-1 space-y-1.5">
              {payroll.kasbonItems.map((k, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>
                    {k.date ? `${dateLabel(k.date)} — ` : ''}
                    <span className="text-mute">Alasan:</span> {k.reason || '—'}
                  </span>
                  <span className="num shrink-0">{rupiah(k.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-2 flex justify-between gap-4 rounded-lg bg-ink px-3 py-3 text-base font-medium text-paper">
          <span>{ongoing ? 'Proyeksi gaji bersih akhir bulan' : 'Gaji bersih'}</span>
          <span className="num">{rupiah(payroll.netSalary)}</span>
        </div>
        {ongoing && (
          <p className="no-print mt-2 text-xs text-mute">
            Proyeksi: sisa hari kerja dianggap hadir tepat waktu. Angka final setelah owner mengunci
            gaji bulan ini.
          </p>
        )}
        {ongoing && payroll.accruedNet != null && (
          <div className="slip-section mt-3 rounded-lg border-2 border-ink p-3">
            <div className="flex justify-between gap-4 font-bold">
              <span>Gaji sementara (sudah menjadi hak)</span>
              <span className="num">{rupiah(payroll.accruedNet)}</span>
            </div>
            <p className="mt-1 text-xs text-mute">
              {payroll.earnedDays} hari hadir × {rupiah(payroll.dailyWage)} − denda &amp; kasbon{' '}
              {rupiah(t.lateFines + t.absencePenalties + t.kasbon)}
            </p>
          </div>
        )}
        {payroll.warning && (
          <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 font-semibold text-warn">
            {payroll.warning} Selisih {rupiah(payroll.shortfall)} tidak terbayar.
          </p>
        )}
        {payroll.legalCapNote && (
          <p className="no-print mt-2 rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn">
            {payroll.legalCapNote}
          </p>
        )}

        <h3 className="slip-section mt-5 font-bold">Rekap kehadiran</h3>
        <p className="mt-1 text-mute">
          {[
            ['Terjadwal', s.scheduledDays],
            ['Hadir', s.present],
            ['Terlambat', s.late],
            ['Izin', s.leave],
            ['Sakit', s.sick],
            ['Alpa', s.absent],
            ['Izin ditolak', s.rejectedLeave],
            ['Menunggu keputusan', s.pendingRequest],
          ]
            .filter(([k, n]) => n > 0 || k === 'Terjadwal' || k === 'Hadir')
            .map(([k, n]) => `${k} ${n}`)
            .join(' · ')}
        </p>
        {showDays && (
          <div className="slip-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="slip-days w-full min-w-[34rem] table-fixed text-left text-xs sm:min-w-0">
              <colgroup>
                <col className="w-[24%]" />
                <col className="w-[14%]" />
                <col className="w-[16%]" />
                <col className="w-[16%]" />
                <col />
              </colgroup>
              <thead className="bg-wash">
                <tr>
                  <th className="p-2">Tanggal</th>
                  <th className="p-2">Status</th>
                  <th className="p-2 text-right">Telat</th>
                  <th className="p-2 text-right">Potongan</th>
                  <th className="p-2">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {payroll.days
                  .filter((d) => d.status !== 'belum_berlangsung')
                  .map((d) => (
                    <tr key={d.date} className="border-t border-line">
                      <td className="p-2">{dateLabel(d.date)}</td>
                      <td className="p-2">{DAY_STATUS[d.status]}</td>
                      <td className="num p-2 text-right">
                        {d.status === 'terlambat' && d.lateMinutes ? duration(d.lateMinutes) : '—'}
                      </td>
                      <td className="num p-2 text-right">
                        {d.fine + d.deduction + d.penalty
                          ? rupiah(d.fine + d.deduction + d.penalty)
                          : '—'}
                      </td>
                      <td className="p-2 text-mute">{d.note || ''}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {s.upcoming > 0 && (
              <p className="border-t border-line p-2 text-xs text-mute">
                {s.upcoming} hari kerja berikutnya belum berlangsung.
              </p>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
