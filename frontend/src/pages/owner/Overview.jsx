import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, ClipboardCheck, ShieldAlert, Wallet } from 'lucide-react';
import {
  Badge,
  Card,
  CardHeader,
  ErrorState,
  PageHeader,
  Spinner,
  StatTile,
} from '../../components/ui';
import ShiftRuler, { clockToMin } from '../../components/ShiftRuler';
import { useAsync } from '../../lib/hooks';
import { get } from '../../lib/api';
import {
  REQUEST_TYPE,
  addMonths,
  clockWita,
  currentMonth,
  dateLabel,
  duration,
  monthLabel,
  rupiah,
  timeWita,
  todayWita,
} from '../../lib/format';

const shiftDay = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Pola kehadiran 7 hari terakhir: tepat waktu vs terlambat, dihitung dari data presensi. */
const CHART_H = 120;

function WeekChart({ rows, headcount, tolerance }) {
  const today = todayWita();
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));
  const stats = days.map((d) => {
    const list = rows.filter((a) => a.workDate === d);
    const late = list.filter((a) => a.lateMinutes > tolerance).length;
    return { d, total: list.length, late, ok: list.length - late };
  });
  const max = Math.max(headcount, ...stats.map((s) => s.total), 1);
  return (
    <Card>
      <CardHeader title="Kehadiran 7 hari terakhir" />
      <div
        className="flex items-end gap-2 sm:gap-4"
        role="img"
        aria-label="Grafik batang kehadiran 7 hari terakhir: tepat waktu dan terlambat"
      >
        {stats.map((s) => (
          <div key={s.d} className="flex flex-1 flex-col items-center gap-1">
            <span className="num text-xs font-semibold">{s.total}</span>
            {/* tinggi dalam piksel agar tidak runtuh pada wadah flex tanpa tinggi pasti */}
            <div
              className="flex w-full max-w-[2.75rem] flex-col justify-end overflow-hidden rounded-lg bg-wash"
              style={{ height: CHART_H }}
            >
              <div
                className="w-full bg-warn"
                style={{ height: Math.round((s.late / max) * CHART_H) }}
                title={`${s.late} terlambat`}
              />
              <div
                className="w-full bg-ink"
                style={{ height: Math.round((s.ok / max) * CHART_H) }}
                title={`${s.ok} tepat waktu`}
              />
            </div>
            <span className="text-xs text-mute">{dateLabel(s.d).slice(0, 3)}</span>
            <span className="num -mt-1 text-xs text-mute">{s.d.slice(8)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-mute">
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-sm bg-ink" />
          Tepat waktu
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-sm bg-warn" />
          Terlambat
        </span>
        <span>Batang penuh = {max} orang</span>
      </p>
    </Card>
  );
}

function phase(shift, nowMin) {
  const s = clockToMin(shift.startTime);
  const e = clockToMin(shift.endTime);
  const crosses = e <= s;
  const inShift = crosses ? nowMin >= s || nowMin < e : nowMin >= s && nowMin < e;
  if (inShift) return 'berjalan';
  return (crosses ? nowMin < s && nowMin >= e : nowMin < s) ? 'belum' : 'lewat';
}

/** Menit sejak shift dimulai (mendukung shift lewat tengah malam). */
const sinceStart = (shift, nowMin) => (nowMin - clockToMin(shift.startTime) + 1440) % 1440;

function TodayPanel({ employees, attendance, schedules, shifts, today, rules, leaves }) {
  const nowMin = clockToMin(clockWita());
  const tolerance = rules.late_tolerance_min;
  const rows = employees.map((e) => {
    const sc = schedules.find((s) => s.userId === e.id && s.date === today);
    const shift = sc && shifts.find((x) => x.id === sc.shiftId);
    const att = attendance.find((x) => x.userId === e.id && x.workDate === today);
    const leave = leaves.find((r) => r.userId === e.id);
    let badge = <Badge>Libur</Badge>;
    if (shift) {
      const ph = phase(shift, nowMin);
      // Presensi masuk ditutup saat telat mencapai batas alpa; setelah itu tanpa presensi = alpa.
      const closed =
        ph === 'lewat' || (ph === 'berjalan' && sinceStart(shift, nowMin) >= rules.late_absent_min);
      if (leave && !att)
        badge = <Badge tone="info">{leave.type === 'sakit' ? 'Sakit' : 'Izin'}</Badge>;
      else if (att?.checkOutAt)
        badge = (
          <Badge tone="success" dot>
            Selesai
          </Badge>
        );
      else if (att)
        badge =
          att.lateMinutes > tolerance ? (
            <Badge tone="warn" dot>
              Telat {duration(att.lateMinutes)}
            </Badge>
          ) : (
            <Badge tone="success" dot>
              Bekerja
            </Badge>
          );
      else if (ph === 'belum') badge = <Badge dot>Belum mulai</Badge>;
      else if (closed)
        badge = (
          <Badge tone="danger" dot>
            Alpa
          </Badge>
        );
      else
        badge = (
          <Badge tone="warn" dot>
            Belum presensi
          </Badge>
        );
    }
    return { e, shift, att, badge };
  });
  const working = rows.filter((r) => r.shift);
  const off = rows.filter((r) => !r.shift);
  return (
    <Card className="lg:col-span-3">
      <CardHeader
        title="Hari ini di kedai"
        action={<span className="text-xs text-mute">{dateLabel(today)}</span>}
      />
      {!employees.length ? (
        <p className="text-sm text-mute">Belum ada karyawan aktif.</p>
      ) : !working.length ? (
        <p className="rounded-xl bg-wash px-3 py-4 text-center text-sm text-mute">
          Tidak ada karyawan yang dijadwalkan hari ini.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {working.map(({ e, shift, att, badge }) => (
            <li key={e.id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/owner/karyawan/${e.id}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {e.name}
                  </Link>
                  <p className="num text-xs text-mute">
                    {shift.name} {shift.startTime}–{shift.endTime}
                    {att ? `, masuk ${timeWita(att.checkInAt)}` : ''}
                  </p>
                </div>
                {badge}
              </div>
              <ShiftRuler
                compact
                className="mt-2"
                start={shift.startTime}
                end={shift.endTime}
                tolerance={tolerance}
                now={nowMin}
                checkIn={att ? clockToMin(timeWita(att.checkInAt)) : null}
                checkOut={att?.checkOutAt ? clockToMin(timeWita(att.checkOutAt)) : null}
                late={att?.lateMinutes > tolerance}
              />
            </li>
          ))}
        </ul>
      )}
      {off.length > 0 && working.length > 0 && (
        <p className="mt-2 text-xs text-mute">
          Libur: {off.map((r) => r.e.name.split(' ')[0]).join(', ')}
        </p>
      )}
    </Card>
  );
}

function PendingPanel({ items }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Menunggu keputusan"
        action={
          items.length > 0 && (
            <Link
              to="/owner/konfirmasi"
              className="text-sm font-semibold text-info hover:underline"
            >
              Buka semua
            </Link>
          )
        }
      />
      {!items.length ? (
        <p className="rounded-xl bg-wash px-3 py-4 text-center text-sm text-mute">
          Tidak ada pengajuan yang menunggu.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {items.slice(0, 5).map((r) => (
            <li key={r.id}>
              <Link
                to="/owner/konfirmasi"
                className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.employeeName}</p>
                  <p className="text-xs text-mute">
                    {REQUEST_TYPE[r.type]}
                    {r.type === 'kasbon' ? ` ${rupiah(r.amount)}` : `, ${dateLabel(r.startDate)}`}
                  </p>
                </div>
                <Badge tone="warn" dot>
                  Menunggu
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PayrollPanel({ rows }) {
  return (
    <Card>
      <CardHeader
        title="Gaji bulan ini"
        hint="Proyeksi: sisa hari kerja dianggap hadir tepat waktu."
        action={
          <Link to="/owner/gaji" className="text-sm font-semibold text-info hover:underline">
            Rincian
          </Link>
        }
      />
      {!rows.length ? (
        <p className="text-sm text-mute">Belum ada data untuk bulan ini.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((p) => (
            <li
              key={p.employee.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-2.5 sm:grid-cols-[1fr_9rem_9rem]"
            >
              <p className="truncate font-medium">{p.employee.name}</p>
              <p className="num hidden text-right text-sm text-danger sm:block">
                {p.totals.totalDeductions ? `− ${rupiah(p.totals.totalDeductions)}` : '—'}
              </p>
              <p className="num text-right font-semibold">{rupiah(p.netSalary)}</p>
              <p className="num col-span-1 text-xs text-mute sm:hidden">
                Potongan {rupiah(p.totals.totalDeductions)}
              </p>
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
    const [pending, approved, att, prev, pay, emp, sch, shifts, rules] = await Promise.all([
      get('/requests', { status: 'pending' }),
      get('/requests', { status: 'approved' }),
      get('/attendance', { month }),
      get('/attendance', { month: addMonths(month, -1) }),
      get('/payroll', { month }),
      get('/employees'),
      get('/schedules', { month }),
      get('/shifts'),
      get('/settings/rules'),
    ]);
    return {
      pending: pending.data,
      approved: approved.data,
      att: att.data,
      week: [...att.data, ...prev.data],
      pay: pay.data,
      emp: emp.data.filter((e) => e.isActive),
      sch: sch.data,
      shifts: shifts.data,
      rules: rules.data,
    };
  }, [month]);
  const { data, error, loading, reload } = useAsync(load);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const today = todayWita();
  const tolerance = data.rules.late_tolerance_min;
  const scheduledToday = data.sch.filter((s) => s.date === today).length;
  const present = data.att.filter((a) => a.workDate === today).length;
  const review = data.att.filter(
    (a) => a.isSuspicious && !a.ownerReview && a.lateMinutes < data.rules.late_absent_min,
  ).length;
  const withData = data.pay.filter((p) => p.hasData);
  const totalCut = withData.reduce((sum, p) => sum + p.totals.totalDeductions, 0);

  return (
    <>
      <PageHeader title="Ringkasan" subtitle={monthLabel(month)} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          to="/owner/konfirmasi"
          icon={ClipboardCheck}
          label="Perlu keputusan"
          value={data.pending.length}
          sub="pengajuan menunggu"
          tone={data.pending.length ? 'alert' : undefined}
        />
        <StatTile
          to="/owner/presensi"
          icon={CalendarCheck}
          label="Sudah masuk"
          value={`${present}/${scheduledToday}`}
          sub="dari yang dijadwalkan hari ini"
        />
        <StatTile
          to="/owner/presensi?tinjau=1"
          icon={ShieldAlert}
          label="Perlu ditinjau"
          value={review}
          sub="presensi tampak janggal"
          tone={review ? 'alert' : undefined}
        />
        <StatTile
          to="/owner/gaji"
          icon={Wallet}
          label="Potongan"
          value={<span className="text-2xl sm:text-3xl">{rupiah(totalCut)}</span>}
          sub="sejauh ini bulan ini"
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <TodayPanel
          employees={data.emp}
          attendance={data.att}
          schedules={data.sch}
          shifts={data.shifts}
          today={today}
          rules={data.rules}
          leaves={data.approved.filter(
            (r) => r.type !== 'kasbon' && r.startDate <= today && today <= r.endDate,
          )}
        />
        <PendingPanel items={data.pending} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <WeekChart rows={data.week} headcount={data.emp.length} tolerance={tolerance} />
        <PayrollPanel rows={withData} />
      </div>
    </>
  );
}
