import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, FileText, LogIn, LogOut, MapPin } from 'lucide-react';
import { Alert, Badge, Button, Card, ErrorState, Spinner, useConfirm } from '../../components/ui';
import ShiftRuler, { clockToMin } from '../../components/ShiftRuler';
import SelfieCapture from '../../components/SelfieCapture';
import { useAuth, useToast } from '../../lib/contexts';
import { useAsync } from '../../lib/hooks';
import { errorMessage, get, send } from '../../lib/api';
import {
  addMonths,
  clockWita,
  currentMonth,
  dateLabel,
  duration,
  lateStatus,
  rupiah,
  timeWita,
  todayWita,
} from '../../lib/format';

// Lokasi WAJIB: tanpa koordinat, jarak ke kedai tidak dapat diperiksa dan server menolak presensi.
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error('Browser ini tidak bisa membaca lokasi. Gunakan browser ponsel versi terbaru.'),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) =>
        reject(
          new Error(
            e.code === 1
              ? 'Izin lokasi ditolak. Buka pengaturan situs di browser (ikon gembok di samping alamat), izinkan Lokasi, lalu coba lagi.'
              : 'Lokasi belum terbaca. Nyalakan GPS, tunggu sinyal (lebih baik dekat jendela/luar ruangan), lalu coba lagi.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

/** Penjelasan singkat mengapa tombol presensi belum/tidak bisa ditekan. */
function reasonText(data) {
  const att = data.attendance;
  if (att && !att.checkOutAt && !data.canCheckOut)
    return 'Batas presensi keluar sudah lewat. Minta owner mengisi jam keluarmu.';
  switch (data.reason) {
    case 'NO_SCHEDULE':
      return 'Hari ini kamu tidak dijadwalkan.';
    case 'NOT_OPEN_YET':
      return data.window
        ? `Presensi masuk dibuka pukul ${timeWita(data.window.opensAt)} WITA.`
        : 'Presensi masuk belum dibuka.';
    case 'CHECKIN_CLOSED':
      return '';
    case 'SHIFT_ENDED':
      return 'Shift ini sudah selesai. Jika lupa presensi, hubungi owner.';
    case 'OUTSIDE_CHECKIN_WINDOW':
      return 'Presensi belum dibuka atau sudah ditutup untuk shift ini.';
    default:
      return '';
  }
}

function attendanceBadge(att, rules) {
  const st = lateStatus(att.lateMinutes, rules);
  return <Badge tone={st.tone}>{st.label}</Badge>;
}

/** Hari libur: tampilkan langsung jadwal berikutnya agar karyawan tidak perlu mencarinya. */
function NextShift() {
  const load = useCallback(async () => {
    const today = todayWita();
    const months = [currentMonth(), addMonths(currentMonth(), 1)];
    const [shifts, ...lists] = await Promise.all([
      get('/shifts'),
      ...months.map((month) => get('/schedules', { month })),
    ]);
    const next = lists
      .flatMap((r) => r.data)
      .filter((s) => s.date > today)
      .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    const shift = next && shifts.data.find((s) => s.id === next.shiftId);
    return next ? { ...next, hours: shift ? `${shift.startTime}–${shift.endTime}` : '' } : null;
  }, []);
  const { data } = useAsync(load);
  return (
    <div>
      <p className="font-medium">Hari ini kamu tidak dijadwalkan.</p>
      {data && (
        <p className="mt-1 text-sm text-mute">
          Shift berikutnya:{' '}
          <span className="font-semibold text-ink">
            {dateLabel(data.date)}, {data.shiftName}
          </span>{' '}
          <span className="num">{data.hours}</span>
        </p>
      )}
      <Link
        to="/app/riwayat?tab=jadwal"
        className="mt-2 inline-block text-sm font-semibold text-info hover:underline"
      >
        Lihat semua jadwal
      </Link>
    </div>
  );
}

function MonthSummary() {
  const month = currentMonth();
  const load = useCallback(() => get('/me/payroll', { month }).then((r) => r.data), [month]);
  const { data } = useAsync(load);
  if (!data?.hasData) return null;
  const present = data.summary.present + data.summary.late;
  const stats = [
    ['Hadir', present, `dari ${data.summary.scheduledDays} hari`],
    ['Terlambat', data.summary.late, 'kali'],
    [
      'Tidak masuk',
      data.summary.absent + data.summary.leave + data.summary.sick + data.summary.rejectedLeave,
      'hari',
    ],
  ];
  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg">Bulan ini</h2>
        <Link to="/app/slip" className="text-sm font-semibold text-info hover:underline">
          Lihat slip
        </Link>
      </div>
      <dl className="mt-3 grid grid-cols-3 divide-x divide-line rounded-xl bg-wash py-3 text-center">
        {stats.map(([label, value, sub]) => (
          <div key={label}>
            <dt className="text-xs text-mute">{label}</dt>
            <dd className="numeral text-3xl">{value}</dd>
            <dd className="text-xs text-mute">{sub}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Gaji sementara</p>
          <p className="text-xs text-mute">
            {present} hari × {rupiah(data.dailyWage)} − denda &amp; kasbon
          </p>
        </div>
        <p className="numeral shrink-0 text-2xl">{rupiah(data.accruedNet ?? 0)}</p>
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
  const [selfieOpen, setSelfieOpen] = useState(false);
  const selfieResolve = useRef(null);
  const load = useCallback(() => get('/attendance/today').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  /** Membuka kamera selfie; hasilnya string foto, null (lanjut tanpa foto) atau undefined (batal). */
  function askSelfie() {
    return new Promise((resolve) => {
      selfieResolve.current = resolve;
      setSelfieOpen(true);
    });
  }
  function finishSelfie(value) {
    setSelfieOpen(false);
    selfieResolve.current?.(value);
    selfieResolve.current = null;
  }

  async function act(kind) {
    if (kind === 'check-out') {
      const ok = await confirm({
        title: 'Presensi keluar sekarang?',
        message: 'Pastikan pekerjaan shift ini sudah selesai.',
        tone: 'warn',
        confirmLabel: 'Ya, presensi keluar',
        icon: LogOut,
      });
      if (!ok) return;
    }
    // Verifikasi wajah (opsional, dinyalakan owner): foto diambil dulu sebelum lokasi dibaca.
    let selfie;
    if (kind === 'check-in' && data.faceCheck) {
      selfie = await askSelfie();
      if (selfie === undefined) return;
    }
    setBusy(true);
    setFormErr('');
    try {
      const position = await getPosition();
      const payload = selfie ? { ...position, selfie } : position;
      const { data: result } = await send('post', `/attendance/${kind}`, payload);
      if (kind === 'check-in') {
        const late = result.lateMinutes;
        const at = timeWita(result.attendance.checkInAt);
        toast.success(
          `Masuk tercatat ${at} WITA${late > data.lateToleranceMin ? `, terlambat ${duration(late)}` : ''}.`,
        );
        if (result.ai.status === 'unavailable') toast.info(result.ai.message);
        const face = result.face;
        if (face?.status === 'matched')
          toast.success(`Wajah cocok (${Math.round(face.confidence * 100)}%).`);
        else if (face?.status === 'mismatch')
          toast.info(
            'Wajah belum cocok. Presensi tetap tercatat dan ditandai untuk ditinjau owner.',
          );
        else if (face?.status === 'skipped')
          toast.info('Presensi tercatat tanpa foto dan ditandai untuk ditinjau owner.');
        else if (face?.status === 'unavailable')
          toast.info('Presensi tercatat, tetapi wajah belum bisa diverifikasi saat ini.');
      } else {
        toast.success(`Keluar tercatat ${timeWita(result.checkOutAt)} WITA. Terima kasih!`);
      }
      await reload();
    } catch (e) {
      const message = errorMessage(e);
      setFormErr(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const att = data.attendance;
  const finished = !!att?.checkOutAt;
  const mode = data.canCheckOut ? 'check-out' : 'check-in';
  const disabled = !data.canCheckIn && !data.canCheckOut;
  const checkoutClosed = !!att && !finished && !data.canCheckOut;
  const hint = finished
    ? 'Presensi hari ini sudah lengkap.'
    : disabled && data.shift
      ? reasonText(data)
      : '';
  const firstName = user.name.split(' ')[0];
  const rules = { late_tolerance_min: data.lateToleranceMin, late_absent_min: data.lateAbsentMin };
  const closed = data.reason === 'CHECKIN_CLOSED' && !att;

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-3xl bg-chrome text-white dark:border dark:border-line">
        <div className="tiles h-2.5" aria-hidden />
        <div className="px-6 pb-6 pt-5">
          <p className="text-sm text-white/70">Halo, {firstName}</p>
          <p
            className="numeral mt-2 text-[3.75rem] leading-none sm:text-7xl"
            aria-label="Jam sekarang (WITA)"
          >
            {clockWita(now).slice(0, 5)}
            <span className="ml-1 text-2xl text-white/50">{clockWita(now).slice(5)}</span>
          </p>
          <p className="mt-2 text-sm text-white/70">{dateLabel(todayWita(now))} (WITA)</p>
        </div>
      </section>

      <Card>
        {data.shift ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg">Shift {data.shift.name}</h2>
              <p className="num font-medium">
                {data.shift.startTime}–{data.shift.endTime}
              </p>
            </div>
            <ShiftRuler
              className="mt-3"
              start={data.shift.startTime}
              end={data.shift.endTime}
              tolerance={data.lateToleranceMin}
              now={clockToMin(clockWita(now))}
              checkIn={att ? clockToMin(timeWita(att.checkInAt)) : null}
              checkOut={att?.checkOutAt ? clockToMin(timeWita(att.checkOutAt)) : null}
              late={att?.lateMinutes > data.lateToleranceMin}
            />
            {att && (
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3">
                <div>
                  <p className="text-xs text-mute">Masuk</p>
                  <p className="num text-xl font-semibold">{timeWita(att.checkInAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-mute">Keluar</p>
                  <p className="num text-xl font-semibold">{timeWita(att.checkOutAt)}</p>
                </div>
                {attendanceBadge(att, rules)}
              </div>
            )}
          </>
        ) : (
          <NextShift />
        )}
      </Card>

      {formErr && <Alert>{formErr}</Alert>}
      {closed && (
        <Card className="border-danger/40 bg-danger-soft text-center">
          <p className="font-display text-xl font-medium text-danger">Presensi masuk ditutup</p>
          <p className="mt-1 text-sm text-ink">
            Batas masuk shift ini pukul {timeWita(data.window.closesAt)} WITA. Datang{' '}
            {duration(data.lateAbsentMin)} atau lebih setelah shift dimulai dihitung alpa.
          </p>
          <p className="mt-2 text-sm text-mute">Ada alasan? Hubungi owner untuk koreksi.</p>
        </Card>
      )}
      {!finished && !checkoutClosed && !closed && data.shift && (
        <Button
          variant="primary"
          loading={busy}
          disabled={disabled}
          onClick={() => act(mode)}
          className="min-h-[84px] w-full !rounded-3xl text-xl"
        >
          {mode === 'check-in' ? (
            <LogIn className="h-6 w-6" aria-hidden />
          ) : (
            <LogOut className="h-6 w-6" aria-hidden />
          )}
          {data.canCheckOut ? 'Presensi Keluar' : 'Presensi Masuk'}
        </Button>
      )}
      {hint && <p className="text-center text-sm text-mute">{hint}</p>}
      {!finished && !disabled && data.shift && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-mute">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          Lokasi GPS wajib aktif saat presensi.
        </p>
      )}

      <MonthSummary />

      <SelfieCapture
        open={selfieOpen}
        onCapture={(photo) => finishSelfie(photo)}
        onSkip={() => finishSelfie(null)}
        onCancel={() => finishSelfie(undefined)}
      />

      <Link
        to="/app/pengajuan"
        className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-line bg-paper px-4 font-semibold transition hover:border-ink"
      >
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-wash">
          <FileText className="h-4 w-4" aria-hidden />
        </span>
        <span className="flex-1">Ajukan izin, sakit, atau kasbon</span>
        <ChevronRight className="h-5 w-5 text-mute" aria-hidden />
      </Link>
    </div>
  );
}
