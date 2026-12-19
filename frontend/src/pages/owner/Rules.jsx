import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MapPin, Save } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  PageHeader,
  Spinner,
  useConfirm,
} from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import { lateFine } from '../../lib/payroll';
import { rupiah } from '../../lib/format';

const GeoMap = lazy(() => import('../../components/GeoMap'));

// Seluruh nilai sudah disetujui owner (docs/ATURAN.md); owner tetap bisa mengubahnya di sini.
const NUM = [
  [
    'late_tolerance_min',
    'Toleransi keterlambatan',
    'menit',
    'Telat sampai batas ini tidak didenda.',
  ],
  ['late_step_min', 'Kelipatan keterlambatan', 'menit', null],
  ['late_step_fine', 'Denda per kelipatan', 'Rp', null],
  [
    'late_absent_min',
    'Batas terlambat jadi alpa',
    'menit',
    'Dihitung dari jam mulai shift. Lewat batas ini presensi masuk ditutup dan hari itu alpa.',
  ],
  [
    'rejected_leave_penalty',
    'Denda alpa',
    'Rp',
    'Juga berlaku untuk izin ditolak dan presensi tidak valid.',
  ],
  ['checkin_window_before_min', 'Presensi dibuka sebelum shift', 'menit', null],
];
const NUMBER_KEYS = [...NUM.map((n) => n[0]), 'geofence_radius_m', 'geofence_lat', 'geofence_lng'];

export default function Rules() {
  const toast = useToast();
  const confirm = useConfirm();
  const load = useCallback(() => get('/settings/rules').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const [probe, setProbe] = useState(31);
  useEffect(() => {
    if (data) setF(data);
  }, [data]);

  if (loading && !f) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!f) return null;
  const set = (k, v) =>
    setF({ ...f, [k]: NUMBER_KEYS.includes(k) ? (v === '' ? '' : Number(v)) : v });

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Perangkat ini tidak mendukung lokasi.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setF((cur) => ({
          ...cur,
          geofence_lat: +pos.coords.latitude.toFixed(6),
          geofence_lng: +pos.coords.longitude.toFixed(6),
        }));
        toast.success('Koordinat terisi dari lokasimu. Jangan lupa simpan.');
      },
      () =>
        toast.error(
          'Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser, atau isi koordinat manual.',
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  async function save() {
    if (
      !(await confirm({
        title: 'Simpan aturan potongan?',
        message:
          'Nilai baru langsung dipakai untuk menghitung ulang gaji semua bulan yang belum dikunci.',
        tone: 'primary',
        confirmLabel: 'Ya, simpan aturan',
        icon: Save,
      }))
    )
      return;
    setBusy(true);
    setErr({});
    try {
      await send('put', '/settings/rules', f);
      toast.success('Aturan disimpan.');
      await reload();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
      toast.error(errorMessage(x));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Pengaturan aturan"
        subtitle="Dipakai untuk menghitung potongan dan memeriksa lokasi presensi."
        actions={
          <Button
            variant="primary"
            icon={Save}
            loading={busy}
            onClick={save}
            className="w-full sm:w-auto"
          >
            Simpan aturan
          </Button>
        }
      />
      {err.form && <Alert>{err.form}</Alert>}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <CardHeader title="Keterlambatan & potongan" />
          <div className="grid gap-4 sm:grid-cols-2">
            {NUM.map(([k, label, unit, hint]) => (
              <Field key={k} label={`${label} (${unit})`} htmlFor={k} error={err[k]} hint={hint}>
                <input
                  id={k}
                  type="number"
                  inputMode="numeric"
                  min="0"
                  className="input"
                  value={f[k]}
                  onChange={(e) => set(k, e.target.value)}
                />
              </Field>
            ))}
          </div>
          <div className="rounded-2xl border border-line bg-wash/50 p-3 text-sm">
            <p className="font-semibold">Rumus yang dipakai</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-mute">
              <li>Denda telat = ceil((telat − toleransi) ÷ kelipatan) × denda per kelipatan.</li>
              <li>
                Alpa (termasuk telat ≥ batas alpa, izin ditolak, presensi tidak valid) = potong 1
                hari gaji + denda alpa.
              </li>
              <li>Izin / sakit yang disetujui = potong 1 hari gaji, tanpa denda.</li>
              <li>
                Batas kasbon = hari hadir bulan ini × gaji harian, dikurangi kasbon yang masih
                aktif.
              </li>
            </ul>
          </div>
          <div className="space-y-3 rounded-2xl border border-line bg-wash/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg">Area &amp; radius kedai</h2>
              <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={!!f.geofence_enabled}
                  onChange={(e) => set('geofence_enabled', e.target.checked)}
                />
                Tandai presensi di luar radius
              </label>
            </div>
            <p className="text-sm text-mute">
              Seret penanda atau ketuk peta untuk menentukan titik kedai. Presensi di luar lingkaran
              ditandai untuk ditinjau, tidak ditolak.
            </p>
            <Suspense
              fallback={
                <div className="grid h-72 place-items-center rounded-2xl border border-line text-sm text-mute">
                  Memuat peta…
                </div>
              }
            >
              <GeoMap
                lat={f.geofence_lat}
                lng={f.geofence_lng}
                radius={f.geofence_radius_m}
                onMove={(p) =>
                  setF((cur) => ({ ...cur, geofence_lat: p.lat, geofence_lng: p.lng }))
                }
              />
            </Suspense>
            <div>
              <label htmlFor="rad" className="flex justify-between text-sm font-semibold">
                <span>Radius</span>
                <span className="num">{f.geofence_radius_m} m</span>
              </label>
              <input
                id="rad"
                type="range"
                min="20"
                max="1000"
                step="10"
                className="mt-1 w-full accent-ink"
                value={Math.min(1000, Math.max(20, Number(f.geofence_radius_m) || 20))}
                onChange={(e) => set('geofence_radius_m', e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Lintang" htmlFor="gl1" error={err.geofence_lat}>
                <input
                  id="gl1"
                  type="number"
                  step="0.000001"
                  className="input"
                  value={f.geofence_lat}
                  onChange={(e) => set('geofence_lat', e.target.value)}
                />
              </Field>
              <Field label="Bujur" htmlFor="gl2" error={err.geofence_lng}>
                <input
                  id="gl2"
                  type="number"
                  step="0.000001"
                  className="input"
                  value={f.geofence_lng}
                  onChange={(e) => set('geofence_lng', e.target.value)}
                />
              </Field>
              <Field label="Radius (meter)" htmlFor="gl3" error={err.geofence_radius_m}>
                <input
                  id="gl3"
                  type="number"
                  min="10"
                  max="100000"
                  className="input"
                  value={f.geofence_radius_m}
                  onChange={(e) => set('geofence_radius_m', e.target.value)}
                />
              </Field>
            </div>
            <Button variant="edit" icon={MapPin} onClick={useMyLocation}>
              Pakai lokasi saya sekarang
            </Button>
          </div>
          <div className="space-y-2 rounded-2xl border border-line bg-wash/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg">Verifikasi wajah (eksperimental)</h2>
              <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={!!f.face_check_enabled}
                  onChange={(e) => set('face_check_enabled', e.target.checked)}
                />
                Aktifkan saat presensi masuk
              </label>
            </div>
            <p className="text-sm text-mute">
              Karyawan diminta foto selfie dari kamera depan. Wajah dicocokkan dengan akun yang
              presensi; bila tidak cocok, presensi tetap tercatat dan hanya ditandai untuk ditinjau,
              tidak ditolak. Foto tidak disimpan. Model baru mengenali akun tertentu; akun lain
              dilewati tanpa diminta foto.
            </p>
          </div>
        </Card>
        <Card className="h-fit">
          <h2 className="text-lg">Coba hitung denda</h2>
          <p className="mt-1 text-sm text-mute">Memakai nilai di formulir, sebelum disimpan.</p>
          <div className="mt-3" />
          <Field label="Terlambat (menit)" htmlFor="probe">
            <input
              id="probe"
              type="number"
              inputMode="numeric"
              min="0"
              className="input"
              value={probe}
              onChange={(e) => setProbe(Math.max(0, Number(e.target.value) || 0))}
            />
          </Field>
          <p className="num mt-4 text-3xl font-medium">
            {lateFine(probe, f) === null ? 'Alpa' : rupiah(lateFine(probe, f))}
          </p>
          {lateFine(probe, f) === null && (
            <p className="mt-1 text-xs text-mute">
              Dipotong 1 hari gaji + {rupiah(f.rejected_leave_penalty)}.
            </p>
          )}
          <table className="mt-4 w-full text-sm">
            <tbody>
              {[20, 21, 30, 31, 41, 59, 60].map((m) => (
                <tr key={m} className="border-t border-line">
                  <td className="py-1.5">{m} menit</td>
                  <td className="num py-1.5 text-right">
                    {lateFine(m, f) === null ? 'Alpa' : rupiah(lateFine(m, f))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
