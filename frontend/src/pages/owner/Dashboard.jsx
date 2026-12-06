import { useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { Alert, Button, Card, MonthPicker, PageHeader, buttonClass } from '../../components/ui';
import { useToast } from '../../lib/contexts';
import { downloadFile, errorMessage } from '../../lib/api';
import { currentMonth } from '../../lib/format';

const URL_DASH = import.meta.env.VITE_DASHBOARD_URL;
const FILES = [
  ['attendance', 'Presensi', 'presensi'],
  ['requests', 'Pengajuan', 'pengajuan'],
  ['payroll', 'Gaji', 'gaji'],
];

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
      <PageHeader
        title="Dasbor & Ekspor"
        subtitle="Analitik kehadiran dan unduhan data bulanan."
        actions={
          URL_DASH ? (
            <a
              href={URL_DASH}
              target="_blank"
              rel="noreferrer"
              className={buttonClass('secondary')}
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Buka di tab baru
            </a>
          ) : null
        }
      />
      {URL_DASH ? (
        <iframe
          title="Dasbor kehadiran"
          src={URL_DASH}
          className="h-[75vh] w-full rounded-2xl border border-line bg-paper"
          loading="lazy"
        />
      ) : (
        <Alert tone="info">
          Dasbor analitik belum tersambung. Sementara itu, data bulanan bisa diunduh di bawah.
        </Alert>
      )}
      <Card className="mt-5">
        <h2 className="text-lg">Unduh data (CSV)</h2>
        <p className="mt-1 text-sm text-mute">
          Bisa dibuka di Excel/Google Sheets atau diunggah ke dasbor untuk memperbarui data.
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
