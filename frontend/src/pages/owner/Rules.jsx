import { useCallback, useEffect, useState } from 'react';
import { Info, MapPin, Save } from 'lucide-react';
import { Alert, Badge, Button, Card, ErrorState, Field, PageHeader, Spinner, useConfirm } from '../../components/ui';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../lib/contexts';
import { errorMessage, fieldErrors, get, send } from '../../lib/api';
import { lateFine } from '../../lib/payroll';
import { rupiah } from '../../lib/format';

// confirmed = nilai sudah disetujui owner (Project Plan); lainnya asumsi tim yang perlu dikonfirmasi.
const NUM = [
  ['late_tolerance_min', 'Toleransi keterlambatan (menit)', true], ['late_step_min', 'Kelipatan keterlambatan (menit)', true],
  ['late_step_fine', 'Denda per kelipatan (Rp)', true], ['rejected_leave_penalty', 'Tambahan potongan alpa / izin ditolak (Rp)', true],
  ['absence_fixed_amount', 'Potongan alpa tetap per hari (Rp)', false],
  ['checkin_window_before_min', 'Presensi dibuka sebelum shift (menit)', false],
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
  useEffect(() => { if (data) setF(data); }, [data]);

  if (loading && !f) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!f) return null;
  const set = (k, v) => setF({ ...f, [k]: NUMBER_KEYS.includes(k) ? (v === '' ? '' : Number(v)) : v });

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Perangkat ini tidak mendukung lokasi.');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setF((cur) => ({ ...cur, geofence_lat: +pos.coords.latitude.toFixed(6), geofence_lng: +pos.coords.longitude.toFixed(6) })); toast.success('Koordinat terisi dari lokasimu. Jangan lupa simpan.'); },
      () => toast.error('Lokasi tidak bisa dibaca. Izinkan akses lokasi di browser, atau isi koordinat manual.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  async function save() {
    if (!(await confirm({ title: 'Simpan aturan potongan?', message: 'Nilai baru dipakai untuk menghitung ulang seluruh gaji bulan yang belum dikunci (termasuk potongan alpa dan izin ditolak).', tone: 'primary', confirmLabel: 'Ya, simpan aturan', icon: Save }))) return;
    setBusy(true); setErr({});
    try { await send('put', '/settings/rules', f); toast.success('Aturan disimpan.'); await reload(); }
    catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); toast.error(errorMessage(x)); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHeader title="Pengaturan aturan" subtitle="Nilai berikut dipakai untuk menghitung potongan." actions={<Button variant="primary" icon={Save} loading={busy} onClick={save}>Simpan aturan</Button>} />
      {err.form && <Alert>{err.form}</Alert>}
      <div className="mb-4"><Alert tone="info"><span className="flex items-start gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><strong>Batas kasbon</strong> dihitung otomatis: jumlah hari yang sudah dihadiri bulan ini × gaji harian karyawan, dikurangi kasbon yang masih aktif. Tidak ada angka tetap yang perlu diatur.</span></span></Alert></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          {NUM.map(([k, label, confirmed]) => (
            <Field key={k} label={<span className="flex flex-wrap items-center gap-2">{label}<Badge tone={confirmed ? 'success' : 'warn'}>{confirmed ? 'Disetujui owner' : 'Asumsi tim'}</Badge></span>} htmlFor={k} error={err[k]}>
              <input id={k} type="number" min="0" className="input" value={f[k]} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
          <Field label={<span className="flex flex-wrap items-center gap-2">Cara menghitung kelipatan<Badge tone="warn">Asumsi tim — perlu konfirmasi</Badge></span>} htmlFor="late_calc_mode">
            <select id="late_calc_mode" className="input" value={f.late_calc_mode} onChange={(e) => set('late_calc_mode', e.target.value)}>
              <option value="after_tolerance">Setelah toleransi: ceil((telat − toleransi) ÷ kelipatan)</option>
              <option value="from_zero">Dari menit pertama: ceil(telat ÷ kelipatan)</option>
            </select>
          </Field>
          <Field label={<span className="flex flex-wrap items-center gap-2">Potongan alpa<Badge tone="warn">Asumsi tim</Badge></span>} htmlFor="absence_deduction_mode">
            <select id="absence_deduction_mode" className="input" value={f.absence_deduction_mode} onChange={(e) => set('absence_deduction_mode', e.target.value)}>
              <option value="daily_wage">Sebesar gaji harian (per hari alpa)</option>
              <option value="fixed">Nilai tetap per hari</option>
            </select>
          </Field>
          {[['approved_leave_deduct', 'Izin disetujui dipotong'], ['approved_sick_deduct', 'Sakit disetujui dipotong'], ['geofence_enabled', 'Tandai presensi di luar area kedai (geofence)']].map(([k, l]) => (
            <label key={k} className="flex min-h-[44px] items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} />{l}<Badge tone="warn">Asumsi tim</Badge></label>
          ))}
          <div className="space-y-3 rounded-2xl border border-line bg-wash/50 p-3">
            <p className="flex flex-wrap items-center gap-2 font-semibold">Titik &amp; radius area kedai <Badge tone="warn">Asumsi tim</Badge></p>
            <p className="text-sm text-mute">Dipakai bila “Tandai presensi di luar area kedai” menyala. Presensi di luar radius hanya ditandai “Di luar area kedai” untuk ditinjau owner, tidak ditolak. Buka halaman ini saat berada di kedai lalu tekan tombol lokasi.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Lintang" htmlFor="gl1" error={err.geofence_lat}><input id="gl1" type="number" step="0.000001" className="input" value={f.geofence_lat} onChange={(e) => set('geofence_lat', e.target.value)} /></Field>
              <Field label="Bujur" htmlFor="gl2" error={err.geofence_lng}><input id="gl2" type="number" step="0.000001" className="input" value={f.geofence_lng} onChange={(e) => set('geofence_lng', e.target.value)} /></Field>
              <Field label="Radius (meter)" htmlFor="gl3" error={err.geofence_radius_m}><input id="gl3" type="number" min="10" className="input" value={f.geofence_radius_m} onChange={(e) => set('geofence_radius_m', e.target.value)} /></Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="edit" icon={MapPin} onClick={useMyLocation}>Pakai lokasi saya sekarang</Button>
              <a className="inline-flex min-h-[44px] items-center rounded-lg border border-ink/30 px-4 text-sm font-semibold hover:bg-wash" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${f.geofence_lat}&mlon=${f.geofence_lng}#map=18/${f.geofence_lat}/${f.geofence_lng}`}>Periksa di peta</a>
            </div>
          </div>
        </Card>
        <Card className="h-fit">
          <h2 className="text-lg font-bold">Coba hitung denda</h2>
          <p className="mt-1 text-sm text-mute">Dengan nilai di formulir (belum perlu disimpan).</p>
          <Field label="Terlambat (menit)" htmlFor="probe"><input id="probe" type="number" min="0" className="input mt-1" value={probe} onChange={(e) => setProbe(Math.max(0, Number(e.target.value) || 0))} /></Field>
          <p className="num mt-4 text-3xl font-extrabold">{rupiah(lateFine(probe, f))}</p>
          <table className="mt-4 w-full text-sm"><tbody>{[20, 21, 30, 31, 41, 60].map((m) => <tr key={m} className="border-t border-line"><td className="py-1.5">{m} menit</td><td className="num py-1.5 text-right">{rupiah(lateFine(m, f))}</td></tr>)}</tbody></table>
        </Card>
      </div>
    </>
  );
}
