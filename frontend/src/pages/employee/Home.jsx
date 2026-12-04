import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, LogOut, MapPin } from 'lucide-react';
import { Alert, Badge, Button, Card, ErrorState, Spinner, useConfirm } from '../../components/ui';
import { useAuth, useToast } from '../../lib/contexts';
import { useAsync } from '../../lib/hooks';
import { errorMessage, get, send } from '../../lib/api';
import { clockWita, dateLabel, timeWita, todayWita } from '../../lib/format';

function getPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  });
}

const REASON_TEXT = {
  NO_SCHEDULE: 'Tidak ada jadwal shift hari ini.',
  OUTSIDE_CHECKIN_WINDOW: 'Presensi belum dibuka atau sudah ditutup untuk shift ini.',
};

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
      if (!pos) toast.info('Lokasi tidak tersedia — presensi dicatat tanpa lokasi.');
      const { data: d } = await send('post', `/attendance/${kind}`, pos || {});
      if (kind === 'check-in') {
        const late = d.lateMinutes;
        toast.success(`Presensi masuk tercatat pukul ${timeWita(d.attendance.checkInAt)} WITA${late > 0 ? ` (terlambat ${late} menit)` : ''}.`);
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
      <div className="rounded-3xl bg-gradient-to-br from-ink via-[#2a1d14] to-brand p-6 text-center text-white shadow-pop">
        <p className="text-sm text-white/60">{dateLabel(todayWita(now))}</p>
        <p className="num mt-1 text-6xl font-extrabold tracking-tight sm:text-7xl" aria-label="Jam sekarang WITA">{clockWita(now)}</p>
        <p className="mt-1 text-xs text-white/60">WITA</p>
        <p className="mt-4 text-sm">Halo, <strong>{user.name}</strong></p>
      </div>

      <Card>
        {data.shift ? (
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-mute">Shift hari ini</p><p className="text-lg font-bold">{data.shift.name}</p></div>
            <p className="num text-lg font-semibold">{data.shift.startTime}–{data.shift.endTime}</p>
          </div>
        ) : <p className="font-semibold">Tidak ada jadwal shift hari ini.</p>}
      </Card>

      {formErr && <Alert>{formErr}</Alert>}
      <Button variant={mode === 'check-in' ? 'primary' : 'dark'} loading={busy} disabled={disabled} onClick={() => act(mode)} className={`min-h-[88px] w-full !rounded-3xl text-xl ${!disabled && !busy ? 'animate-ring' : ''}`}>
        {mode === 'check-in' ? <LogIn className="h-6 w-6" aria-hidden /> : <LogOut className="h-6 w-6" aria-hidden />}{label}
      </Button>
      {hint && <p className="text-center text-sm text-mute">{hint}</p>}
      <p className="flex items-start gap-2 text-xs text-mute"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Lokasi hanya diminta saat presensi dan dicatat untuk pemeriksaan. Jika ditolak, presensi tetap bisa dengan catatan “tanpa lokasi”.</p>

      {att && (
        <Card>
          <p className="mb-2 text-sm font-semibold text-mute">Status terakhir</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div><p className="text-xs text-mute">Masuk</p><p className="num text-xl font-bold">{timeWita(att.checkInAt)}</p></div>
            <div><p className="text-xs text-mute">Keluar</p><p className="num text-xl font-bold">{timeWita(att.checkOutAt)}</p></div>
            {att.lateMinutes > 0 ? <Badge tone={att.lateMinutes > 20 ? 'danger' : 'warn'}>Terlambat {att.lateMinutes} menit</Badge> : <Badge tone="success">Tepat waktu</Badge>}
            {!att.hasLocation && <Badge>Tanpa lokasi</Badge>}
          </div>
        </Card>
      )}
      <Link to="/app/pengajuan" className="flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-white px-4 font-semibold shadow-card transition hover:border-accent hover:text-accent">Ajukan izin, sakit, atau kasbon <span aria-hidden>›</span></Link>
    </div>
  );
}
