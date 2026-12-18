import { useCallback, useMemo, useState } from 'react';
import { Download, ExternalLink, RefreshCw } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  ErrorState,
  MonthPicker,
  PageHeader,
  Spinner,
  buttonClass,
} from '../../components/ui';
import { useToast } from '../../lib/contexts';
import { downloadFile, errorMessage, send } from '../../lib/api';
import { buildDashboardUrl } from '../../lib/dashboardEmbed';
import { useAsync } from '../../lib/hooks';
import { useTheme } from '../../lib/theme';
import { currentMonth } from '../../lib/format';

const URL_DASH = import.meta.env.VITE_DASHBOARD_URL;
const FILES = [
  ['attendance', 'Presensi', 'presensi'],
  ['requests', 'Pengajuan', 'pengajuan'],
  ['payroll', 'Gaji', 'gaji'],
];

/** Dasbor Streamlit dalam iframe. Token singkat diminta ke API tiap dibuka; owner tidak perlu login lagi. */
function EmbeddedDashboard() {
  const { theme } = useTheme();
  const requestToken = useCallback(() => send('post', '/auth/dashboard-token'), []);
  const { data, error, loading, reload } = useAsync(requestToken);
  const token = data?.data?.token;
  const src = useMemo(() => buildDashboardUrl(URL_DASH, { token, theme }), [token, theme]);
  const newTabSrc = useMemo(
    () => buildDashboardUrl(URL_DASH, { token, theme, embed: false }),
    [token, theme],
  );

  if (loading) return <Spinner label="Menyiapkan dasbor…" />;
  if (error || !src)
    return <ErrorState message={error || 'Alamat dasbor tidak valid.'} onRetry={reload} />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-mute">
          Dasbor otomatis memakai sesi Anda dan berlaku 1 jam. Bila muncul pesan sesi berakhir, muat
          ulang.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={reload}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Muat ulang dasbor
          </Button>
          <a href={newTabSrc} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
            <ExternalLink className="h-4 w-4" aria-hidden />
            Buka di tab baru
          </a>
        </div>
      </div>
      <iframe
        title="Dasbor kehadiran"
        src={src}
        className="h-[75vh] w-full rounded-2xl border border-line bg-paper"
        referrerPolicy="no-referrer"
        loading="lazy"
      />
    </>
  );
}

export default function Dashboard() {
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [busy, setBusy] = useState('');
  async function dl(key, name) {
    setBusy(key);
    try {
      await downloadFile(`/reports/${key}.csv`, { month }, `${name}_${month}.csv`);
      toast.success('Berkas diunduh.');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  return (
    <>
      <PageHeader title="Dasbor & Ekspor" subtitle="Analitik kehadiran dan unduhan data bulanan." />
      {URL_DASH ? (
        <EmbeddedDashboard />
      ) : (
        <Alert tone="info">
          Dasbor analitik belum tersambung. Sementara itu, data bulanan bisa diunduh di bawah.
        </Alert>
      )}
      <Card className="mt-5">
        <h2 className="text-lg">Unduh data (CSV)</h2>
        <p className="mt-1 text-sm text-mute">
          Bisa dibuka di Excel atau Google Sheets. Dasbor di atas membaca data langsung dari
          aplikasi, jadi tidak perlu mengunggah berkas.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MonthPicker value={month} onChange={setMonth} />
          {FILES.map(([k, l, n]) => (
            <Button key={k} variant="secondary" loading={busy === k} onClick={() => dl(k, n)}>
              <Download className="h-4 w-4" aria-hidden />
              {l}.csv
            </Button>
          ))}
        </div>
      </Card>
    </>
  );
}
