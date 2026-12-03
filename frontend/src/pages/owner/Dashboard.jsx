import { useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { Alert, Button, Card, MonthPicker, PageHeader } from '../../components/ui';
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
        title="Dasbor"
        subtitle="Analitik kehadiran interaktif (Streamlit, dibuat tim Data Science)."
        actions={
          URL_DASH ? (
            <a
              href={URL_DASH}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-ink px-4 text-sm font-semibold hover:bg-wash"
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
          className="h-[75vh] w-full rounded-xl border border-line bg-white"
          loading="lazy"
        />
      ) : (
        <Alert tone="warn">
          Alamat dasbor belum diatur. Isi <code>VITE_DASHBOARD_URL</code> dengan URL Streamlit tim
          Data Science, lalu build ulang.
        </Alert>
      )}
      <Card className="mt-5">
        <h2 className="text-lg font-bold">Data untuk dasbor</h2>
        <p className="mt-1 text-sm text-mute">
          Unduh CSV bulanan lalu unggah ke dasbor Streamlit untuk memperbarui data.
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
