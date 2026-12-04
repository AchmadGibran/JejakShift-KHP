import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, ScanSearch, UserCheck, Wallet } from 'lucide-react';
import { Card, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import { addMonths, currentMonth, dateLabel, monthLabel, rupiah, todayWita } from '../../lib/format';

const Stat = ({ to, label, value, sub, alert, icon: Icon }) => (
  <Link to={to} className="group block rounded-2xl border border-line/80 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-accent">
    <div className="flex items-center justify-between"><p className="text-sm font-semibold text-mute">{label}</p>{Icon && <span className={`grid h-9 w-9 place-items-center rounded-xl transition ${alert ? 'bg-accent text-white' : 'bg-brand-soft text-brand group-hover:bg-accent group-hover:text-white'}`}><Icon className="h-5 w-5" aria-hidden /></span>}</div>
    <p className={`num mt-1 text-4xl font-extrabold ${alert ? 'text-accent' : ''}`}>{value}</p>
    {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
  </Link>
);

const shiftDay = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

/** Pola kehadiran 7 hari terakhir: tepat waktu vs terlambat, dihitung dari data presensi. */
const CHART_H = 128;

function WeekChart({ rows, headcount }) {
  const today = todayWita();
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));
  const stats = days.map((d) => { const r = rows.filter((a) => a.workDate === d); const late = r.filter((a) => a.lateMinutes > 0).length; return { d, total: r.length, late, ok: r.length - late }; });
  const max = Math.max(headcount, ...stats.map((s) => s.total), 1);
  return (
    <Card className="mt-5">
      <h2 className="text-lg font-bold">Pola kehadiran 7 hari terakhir</h2>
      <div className="mt-4 flex items-end gap-2 sm:gap-4" role="img" aria-label="Grafik batang kehadiran 7 hari terakhir">
        {stats.map((s) => (
          <div key={s.d} className="flex flex-1 flex-col items-center gap-1">
            <span className="num text-xs font-semibold">{s.total}</span>
            {/* tinggi dalam piksel (bukan persen) agar tidak runtuh menjadi 0 pada wadah flex tanpa tinggi pasti */}
            <div className="flex w-full max-w-[3rem] flex-col justify-end overflow-hidden rounded-t-lg" style={{ height: CHART_H }}>
              <div className="w-full bg-warn" style={{ height: Math.round((s.late / max) * CHART_H) }} title={`${s.late} terlambat`} />
              <div className="w-full bg-accent" style={{ height: Math.round((s.ok / max) * CHART_H) }} title={`${s.ok} tepat waktu`} />
            </div>
            <span className="text-[11px] text-mute">{dateLabel(s.d).slice(0, 3)} {s.d.slice(8)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-mute"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-accent" />Tepat waktu</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-warn" />Terlambat</span><span>Tinggi penuh = {max} karyawan</span></p>
    </Card>
  );
}

export default function Overview() {
  const month = currentMonth();
  const load = useCallback(async () => {
    const [pending, att, prev, pay, emp] = await Promise.all([
      get('/requests', { status: 'pending' }), get('/attendance', { month }), get('/attendance', { month: addMonths(month, -1) }),
      get('/payroll', { month }), get('/employees'),
    ]);
    return { pending: pending.data, att: att.data, week: [...att.data, ...prev.data], pay: pay.data, emp: emp.data.filter((e) => e.isActive) };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const today = todayWita();
  const present = data.att.filter((a) => a.workDate === today).length;
  const review = data.att.filter((a) => a.isSuspicious && !a.ownerReview).length;
  const withData = data.pay.filter((p) => p.hasData);
  const totalCut = withData.reduce((s, p) => s + p.totals.totalDeductions, 0);
  const totalBase = withData.reduce((s, p) => s + p.grossPay, 0);
  return (
    <>
      <PageHeader title="Ringkasan" subtitle={`Kedai Hitam Putih · ${monthLabel(month)}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={ClipboardCheck} to="/owner/konfirmasi" label="Perlu konfirmasi" value={data.pending.length} sub="izin, sakit, kasbon menunggu" alert={data.pending.length > 0} />
        <Stat icon={UserCheck} to="/owner/presensi" label="Presensi hari ini" value={`${present}/${data.emp.length}`} sub="karyawan aktif yang sudah masuk" />
        <Stat icon={ScanSearch} to="/owner/presensi" label="Perlu ditinjau" value={review} sub="presensi bertanda mencurigakan" alert={review > 0} />
        <Stat icon={Wallet} to="/owner/gaji" label="Potongan bulan ini" value={rupiah(totalCut)} sub={`sampai hari ini · total gaji pokok ${rupiah(totalBase)}`} />
      </div>
      <WeekChart rows={data.week} headcount={data.emp.length} />
      <Card className="mt-5">
        <h2 className="text-lg font-bold">Ringkasan gaji per karyawan</h2>
        {!withData.length ? <p className="mt-2 text-mute">Belum ada data untuk bulan ini.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-line text-mute"><th className="py-2">Karyawan</th><th className="py-2 text-right">Potongan sejauh ini</th><th className="py-2 text-right">Gaji bersih (estimasi)</th></tr></thead>
              <tbody>{withData.map((p) => (
                <tr key={p.employee.id} className="border-b border-line last:border-0"><td className="py-2 font-medium">{p.employee.name}</td><td className="num py-2 text-right">{rupiah(p.totals.totalDeductions)}</td><td className="num py-2 text-right font-semibold">{rupiah(p.netSalary)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-mute">Estimasi gaji bersih = gaji pokok dikurangi potongan yang sudah terjadi; belum final sampai bulan dikunci. Angka dari DATA CONTOH dan aturan di Pengaturan Aturan.</p>
      </Card>
    </>
  );
}
