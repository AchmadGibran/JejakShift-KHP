import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pencil, Plus, Power, PowerOff } from 'lucide-react';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Spinner,
  cx,
  useConfirm,
} from '../../../components/ui';
import { useAsync } from '../../../lib/hooks';
import { useToast } from '../../../lib/contexts';
import { errorMessage, get, send } from '../../../lib/api';
import { rupiah } from '../../../lib/format';
import EmployeeForm from './EmployeeForm';

/** Daftar karyawan beserta aksi ubah, aktif/nonaktif, dan tautan rincian. */
export default function EmployeeList() {
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const load = useCallback(() => get('/employees').then((r) => r.data), []);
  const { data, error, loading, reload } = useAsync(load);
  async function toggle(e) {
    const off = e.isActive;
    const ok = await confirm({
      title: off ? `Nonaktifkan ${e.name}?` : `Aktifkan ${e.name}?`,
      message: off
        ? 'Karyawan tidak bisa masuk ke aplikasi dan tidak muncul di jadwal baru. Riwayat presensi dan gaji tetap tersimpan.'
        : 'Karyawan bisa masuk lagi ke aplikasi.',
      tone: off ? 'danger' : 'success',
      confirmLabel: off ? 'Ya, nonaktifkan' : 'Ya, aktifkan',
      icon: off ? PowerOff : Power,
    });
    if (!ok) return;
    try {
      await send('patch', `/employees/${e.id}/active`, { isActive: !e.isActive });
      toast.success(off ? 'Karyawan dinonaktifkan.' : 'Karyawan diaktifkan.');
      reload();
    } catch (x) {
      toast.error(errorMessage(x));
    }
  }
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setForm({})}
          className="w-full sm:w-auto"
        >
          Tambah karyawan
        </Button>
      </div>
      {!data.length ? (
        <EmptyState
          title="Belum ada karyawan"
          text="Tambahkan karyawan agar bisa dijadwalkan dan presensi."
        />
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {data.map((e) => (
              <li key={e.id}>
                <Card className={cx('!p-3.5', !e.isActive && 'opacity-70')}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{e.name}</p>
                      <p className="text-xs text-mute">
                        @{e.username}, {rupiah(e.dailyWage)}/hari
                      </p>
                    </div>
                    <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
                      {e.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ButtonLink to={`/owner/karyawan/${e.id}`} variant="view" size="sm" icon={Eye}>
                      Rincian
                    </ButtonLink>
                    <Button variant="edit" size="sm" icon={Pencil} onClick={() => setForm(e)}>
                      Ubah
                    </Button>
                    <Button
                      variant={e.isActive ? 'danger' : 'success'}
                      size="sm"
                      icon={e.isActive ? PowerOff : Power}
                      onClick={() => toggle(e)}
                    >
                      {e.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <Card className="hidden overflow-x-auto !p-0 md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-wash/60">
                  <th className="th">Nama</th>
                  <th className="th">Username</th>
                  <th className="th text-right">Gaji harian</th>
                  <th className="th">Status</th>
                  <th className="th">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((e) => (
                  <tr
                    key={e.id}
                    className={cx(
                      'row-hover border-b border-line last:border-0',
                      !e.isActive && 'opacity-60',
                    )}
                  >
                    <td className="p-3 font-semibold">
                      <Link to={`/owner/karyawan/${e.id}`} className="hover:underline">
                        {e.name}
                      </Link>
                    </td>
                    <td className="p-3 text-mute">@{e.username}</td>
                    <td className="num p-3 text-right">{rupiah(e.dailyWage)}</td>
                    <td className="p-3">
                      <Badge tone={e.isActive ? 'success' : 'neutral'} dot>
                        {e.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <ButtonLink
                          to={`/owner/karyawan/${e.id}`}
                          variant="view"
                          size="sm"
                          icon={Eye}
                        >
                          Rincian
                        </ButtonLink>
                        <Button variant="edit" size="sm" icon={Pencil} onClick={() => setForm(e)}>
                          Ubah
                        </Button>
                        <Button
                          variant={e.isActive ? 'danger' : 'success'}
                          size="sm"
                          icon={e.isActive ? PowerOff : Power}
                          onClick={() => toggle(e)}
                        >
                          {e.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      {form && (
        <EmployeeForm emp={form.id ? form : null} onClose={() => setForm(null)} onDone={reload} />
      )}
    </>
  );
}

/* ---------------- Shift ---------------- */
