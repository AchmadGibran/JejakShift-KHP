import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, LogOut, MapPin } from 'lucide-react';
import { Alert, Badge, Button, Card, ErrorState, Spinner, useConfirm } from '../../components/ui';
import { useAuth, useToast } from '../../lib/contexts';
import { useAsync } from '../../lib/hooks';
import { errorMessage, get, send } from '../../lib/api';
import ShiftRuler, { clockToMin } from '../../components/ShiftRuler';
import { clockWita, currentMonth, dateLabel, rupiah, timeWita, todayWita } from '../../lib/format';

// Lokasi WAJIB: tanpa koordinat, jarak ke kedai tidak dapat diperiksa dan server menolak presensi.
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Perangkat/browser ini tidak mendukung lokasi, jadi presensi tidak bisa dicatat. Gunakan ponsel dengan browser terbaru.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1
        ? 'Izin lokasi ditolak. Presensi wajib dengan lokasi aktif: ketuk ikon gembok di address bar → Izin → Lokasi → Izinkan, nyalakan GPS, lalu coba lagi.'
        : 'Lokasi belum terbaca. Nyalakan GPS, pastikan sinyal baik (lebih baik di luar ruangan), lalu coba lagi.')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

const REASON_TEXT = {
  NO_SCHEDULE: 'Tidak ada jadwal shift hari ini.',
  OUTSIDE_CHECKIN_WINDOW: 'Presensi belum dibuka atau sudah ditutup untuk shift ini.',
};

function MonthSummary() {
  const month = currentMonth();
  const load = useCallback(() => get('/me/payroll', { month }).then((r) => r.data), [month]);
  const { data } = useAsync(load);
  if (!data || !data.hasData) return null;
  const hadir = data.summary.present + data.summary.late;
  const items = [['Hadir', `${hadir}`, `dari ${data.summary.scheduledDays} hari`], ['Terlambat', `${data.summary.late}`, 'kali'], ['Potongan', rupiah(data.totals.totalDeductions), 'sejauh ini']];
  return (
    <Card>
      <p className="mb-3 text-sm font-semibold text-mute">Bulan ini</p>
      <dl className="grid grid-cols-3 gap-3">
        {items.map(([k, v, s]) => (
          <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className={`numeral mt-1 ${v.length > 6 ? 'text-xl' : 'text-3xl'}`}>{v}</dd><dd className="text-xs text-mute">{s}</dd></div>
        ))}
      </dl>
      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <p className="text-xs text-mute">Gaji sementara yang sudah jadi hakmu<br />({hadir} hari × {rupiah(data.dailyWage)} − denda − kasbon)</p>
        <p className="numeral text-2xl">{rupiah(data.accruedNet ?? data.dailyWage * hadir)}</p>
      </div>
    </Card>
  );
}

export default function Home() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [now, setNow] = useState(new Date());
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const load = useCallback(() => get('/attendance/today').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  async function act(kind) {
    if (kind === 'check-out' && !(await confirm({ title: 'Presensi keluar sekarang?', message: 'Pastikan pekerjaan shift ini sudah selesai.', tone: 'warn', confirmLabel: 'Ya, presensi keluar', icon: LogOut }))) return;
    setBusy(true); setFormErr('');
    try {
      const pos = await getPosition();
      const { data: d } = await send('post', `/attendance/${kind}`, pos);
      if (kind === 'check-in') {
        const late = d.lateMinutes;
        if (late >= data.lateAbsentMin) toast.error(`Presensi masuk tercatat pukul ${timeWita(d.attendance.checkInAt)} WITA, tetapi terlambat ${late} menit (batas ${data.lateAbsentMin} menit) sehingga dihitung alpa.`);
        else toast.success(`Presensi masuk tercatat pukul ${timeWita(d.attendance.checkInAt)} WITA${late > 0 ? ` (terlambat ${late} menit)` : ''}.`);
        if (d.ai.status === 'unavailable') toast.info(d.ai.message);
      } else toast.success(`Presensi keluar tercatat pukul ${timeWita(d.checkOutAt)} WITA. Terima kasih!`);
      await reload();
    } catch (e) { const m = errorMessage(e); setFormErr(m); toast.error(m); } finally { setBusy(false); }
  }

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const att = data.attendance;
  const done = att?.checkOutAt;
  const mode = data.canCheckOut ? 'check-out' : 'check-in';
  const disabled = !data.canCheckIn && !data.canCheckOut;
  const label = data.canCheckOut ? 'Presensi Keluar' : 'Presensi Masuk';
  const hint = done ? 'Presensi hari ini sudah selesai.' : att && !data.canCheckOut ? '' : disabled ? REASON_TEXT[data.reason] || '' : '';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-chrome p-6 text-center text-white">
        <p className="text-sm text-white/60">{dateLabel(todayWita(now))}</p>
        <p className="numeral mt-1 text-6xl sm:text-7xl" aria-label="Jam sekarang WITA">{clockWita(now)}</p>
        <p className="mt-1 text-xs text-white/60">WITA</p>
        <p className="mt-4 text-sm">Halo, <strong>{user.name}</strong></p>
      </div>

      <Card>
        {data.shift ? (
          <>
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-mute">Shift hari ini</p><p className="text-lg font-semibold">{data.shift.name}</p></div>
              <p className="num text-lg font-medium">{data.shift.startTime}–{data.shift.endTime}</p>
            </div>
            <ShiftRuler className="mt-4" start={data.shift.startTime} end={data.shift.endTime} now={clockToMin(clockWita(now))}
              checkIn={att ? clockToMin(timeWita(att.checkInAt)) : null} checkOut={att?.checkOutAt ? clockToMin(timeWita(att.checkOutAt)) : null} late={att?.lateMinutes > 0} />
          </>
        ) : <p className="font-semibold">Tidak ada jadwal shift hari ini.</p>}
      </Card>

      {formErr && <Alert>{formErr}</Alert>}
      <Button variant="primary" loading={busy} disabled={disabled} onClick={() => act(mode)} className="min-h-[88px] w-full !rounded-2xl text-xl">
        {mode === 'check-in' ? <LogIn className="h-6 w-6" aria-hidden /> : <LogOut className="h-6 w-6" aria-hidden />}{label}
      </Button>
      {hint && <p className="text-center text-sm text-mute">{hint}</p>}
      <p className="flex items-start gap-2 text-xs text-mute"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>Lokasi (GPS) <strong>wajib aktif</strong> saat presensi masuk dan keluar agar jarak ke kedai bisa diperiksa. Tanpa izin lokasi, presensi tidak dapat dicatat.</span></p>

      {att && (
        <Card>
          <p className="mb-2 text-sm font-semibold text-mute">Status terakhir</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div><p className="text-xs text-mute">Masuk</p><p className="num text-xl font-bold">{timeWita(att.checkInAt)}</p></div>
            <div><p className="text-xs text-mute">Keluar</p><p className="num text-xl font-bold">{timeWita(att.checkOutAt)}</p></div>
            {att.lateMinutes >= data.lateAbsentMin ? <Badge tone="danger">Terlambat {att.lateMinutes} menit · dihitung alpa</Badge>
              : att.lateMinutes > 0 ? <Badge tone={att.lateMinutes > data.lateToleranceMin ? 'danger' : 'warn'}>Terlambat {att.lateMinutes} menit</Badge> : <Badge tone="success">Tepat waktu</Badge>}
            {!att.hasLocation && <Badge>Manual / tanpa lokasi</Badge>}
          </div>
        </Card>
      )}
      <MonthSummary />
      <Link to="/app/pengajuan" className="flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-paper px-4 font-semibold transition hover:border-ink">Ajukan izin, sakit, atau kasbon <span aria-hidden>›</span></Link>
    </div>
  );
}
