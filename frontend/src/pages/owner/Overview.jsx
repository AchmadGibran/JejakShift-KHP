import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, ErrorState, PageHeader, Spinner } from '../../components/ui';
import ShiftRuler, { clockToMin } from '../../components/ShiftRuler';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import { REQUEST_TYPE, addMonths, clockWita, currentMonth, dateLabel, monthLabel, rupiah, todayWita } from '../../lib/format';

const Stat = ({ to, label, value, sub, alert }) => (
  <Link to={to} className={`block rounded-2xl border bg-paper p-4 transition hover:border-ink ${alert ? 'border-ink' : 'border-line'}`}>
    <p className="text-sm font-medium text-mute">{label}</p>
    <p className="numeral mt-2 text-4xl">{value}</p>
    <p className="mt-1 text-xs text-mute">{sub}</p>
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
              <div className="w-full bg-ink" style={{ height: Math.round((s.ok / max) * CHART_H) }} title={`${s.ok} tepat waktu`} />
            </div>
            <span className="text-xs text-mute">{dateLabel(s.d).slice(0, 3)} {s.d.slice(8)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-mute"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-ink" />Tepat waktu</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-warn" />Terlambat</span><span>Tinggi penuh = {max} karyawan</span></p>
    </Card>
  );
}

function phase(sh, nowMin) {
  const s = clockToMin(sh.startTime); const e = clockToMin(sh.endTime);
  const crosses = e <= s;
  const inShift = crosses ? nowMin >= s || nowMin < e : nowMin >= s && nowMin < e;
  return inShift ? 'berjalan' : (crosses ? nowMin < s && nowMin >= e : nowMin < s) ? 'belum' : 'lewat';
}

function TodayPanel({ emp, att, sch, shifts, today }) {
  const nowMin = clockToMin(clockWita());
  return (
    <Card className="lg:col-span-3">
      <div className="flex items-baseline justify-between"><h2 className="text-lg font-medium">Hari ini di kedai</h2><span className="text-xs text-mute">{dateLabel(today)}</span></div>
      {!emp.length ? <p className="mt-3 text-sm text-mute">Belum ada karyawan aktif.</p> : (
        <ul className="mt-2 divide-y divide-line">
          {emp.map((e) => {
            const sc = sch.find((s) => s.userId === e.id && s.date === today);
            const sh = sc && shifts.find((x) => x.id === sc.shiftId);
            const a = att.find((x) => x.userId === e.id && x.workDate === today);
            let badge = <Badge>Tidak terjadwal</Badge>;
            if (sh) {
              const ph = phase(sh, nowMin);
              if (a?.checkOutAt) badge = <Badge tone="success" dot>Selesai</Badge>;
              else if (a) badge = a.lateMinutes > 0 ? <Badge tone="warn" dot>Telat {a.lateMinutes} mnt</Badge> : <Badge tone="success" dot>Bekerja</Badge>;
              else if (ph === 'belum') badge = <Badge dot>Belum mulai</Badge>;
              else badge = <Badge tone={ph === 'lewat' ? 'danger' : 'warn'} dot>Belum presensi</Badge>;
            }
            return (
              <li key={e.id} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-4 py-3">
                <div className="min-w-0"><p className="truncate font-medium">{e.name}</p><p className="num text-xs text-mute">{sh ? `${sh.name} ${sh.startTime}–${sh.endTime}` : 'Libur'}</p></div>
                {sh ? <ShiftRuler compact start={sh.startTime} end={sh.endTime} now={nowMin}
                  checkIn={a ? clockToMin(new Date(a.checkInAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' })) : null}
                  checkOut={a?.checkOutAt ? clockToMin(new Date(a.checkOutAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' })) : null}
                  late={a?.lateMinutes > 0} /> : <span />}
                <div className="justify-self-end">{badge}</div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function PendingPanel({ items }) {
  return (
    <Card className="lg:col-span-2">
      <div className="flex items-baseline justify-between"><h2 className="text-lg font-medium">Menunggu keputusan</h2><Link to="/owner/konfirmasi" className="text-xs font-medium hover:underline">Buka semua</Link></div>
      {!items.length ? <p className="mt-3 text-sm text-mute">Tidak ada pengajuan yang menunggu.</p> : (
        <ul className="mt-2 divide-y divide-line">
          {items.slice(0, 5).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{r.employeeName}</p>
                <p className="text-xs text-mute">{REQUEST_TYPE[r.type]}{r.type === 'kasbon' ? `, ${rupiah(r.amount)}` : r.startDate ? `, ${dateLabel(r.startDate)}` : ''}</p></div>
              <Badge tone="warn" dot>Menunggu</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Overview() {
  const month = currentMonth();
  const load = useCallback(async () => {
    const [pending, att, prev, pay, emp, sch, shifts] = await Promise.all([
      get('/requests', { status: 'pending' }), get('/attendance', { month }), get('/attendance', { month: addMonths(month, -1) }),
      get('/payroll', { month }), get('/employees'), get('/schedules', { month }), get('/shifts'),
    ]);
    return { pending: pending.data, att: att.data, week: [...att.data, ...prev.data], pay: pay.data, emp: emp.data.filter((e) => e.isActive), sch: sch.data, shifts: shifts.data };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const today = todayWita();
  const present = data.att.filter((a) => a.workDate === today).length;
  const review = data.att.filter((a) => a.isSuspicious && !a.ownerReview && a.lateMinutes < 60).length;
  const withData = data.pay.filter((p) => p.hasData);
  const totalCut = withData.reduce((s, p) => s + p.totals.totalDeductions, 0);
  const totalBase = withData.reduce((s, p) => s + p.grossPay, 0);
  return (
    <>
      <PageHeader title="Ringkasan" subtitle={`Kedai Hitam Putih, ${monthLabel(month)}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat to="/owner/konfirmasi" label="Perlu konfirmasi" value={data.pending.length} sub="izin, sakit, kasbon menunggu" alert={data.pending.length > 0} />
        <Stat to="/owner/presensi" label="Presensi hari ini" value={`${present}/${data.emp.length}`} sub="karyawan aktif yang sudah masuk" />
        <Stat to="/owner/presensi" label="Perlu ditinjau" value={review} sub="presensi bertanda mencurigakan" alert={review > 0} />
        <Stat to="/owner/gaji" label="Potongan bulan ini" value={rupiah(totalCut)} sub={`sampai hari ini · proyeksi total gaji ${rupiah(totalBase)}`} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <TodayPanel emp={data.emp} att={data.att} sch={data.sch} shifts={data.shifts} today={today} />
        <PendingPanel items={data.pending} />
      </div>
      <WeekChart rows={data.week} headcount={data.emp.length} />
      <Card className="mt-5">
        <h2 className="text-lg font-medium">Ringkasan gaji per karyawan</h2>
        {!withData.length ? <p className="mt-2 text-mute">Belum ada data untuk bulan ini.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-line text-mute"><th className="py-2">Karyawan</th><th className="py-2 text-right">Penghasilan berjalan</th><th className="py-2 text-right">Potongan sejauh ini</th><th className="py-2 text-right">Proyeksi gaji bulan ini</th></tr></thead>
              <tbody>{withData.map((p) => (
                <tr key={p.employee.id} className="border-b border-line last:border-0"><td className="py-2 font-medium">{p.employee.name}</td><td className="num py-2 text-right">{rupiah(p.dailyWage * (p.summary.present + p.summary.late))}</td><td className="num py-2 text-right">{rupiah(p.totals.totalDeductions)}</td><td className="num py-2 text-right font-semibold">{rupiah(p.netSalary)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-mute">Penghasilan berjalan = gaji harian × hari yang sudah dihadiri. Proyeksi gaji bulan ini = gaji harian × SEMUA hari terjadwal bulan ini − potongan yang sudah terjadi, dengan asumsi sisa hari dihadiri penuh; belum final sampai bulan berakhir dan dikunci. Angka dari DATA CONTOH dan aturan di Pengaturan Aturan.</p>
      </Card>
    </>
  );
}
