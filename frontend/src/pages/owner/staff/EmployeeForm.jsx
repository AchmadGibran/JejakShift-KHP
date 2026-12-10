import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alert, Button, Field, Modal, useConfirm } from '../../../components/ui';
import { useToast } from '../../../lib/contexts';
import { errorMessage, fieldErrors, send } from '../../../lib/api';
import { rupiah } from '../../../lib/format';

/** Formulir tambah/ubah karyawan. */
export default function EmployeeForm({ emp, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({
    name: emp?.name || '',
    username: emp?.username || '',
    dailyWage: emp?.dailyWage ?? '',
    phone: emp?.phone || '',
    password: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr({});
    const wageChanged = emp && Number(f.dailyWage) !== emp.dailyWage;
    const ok = await confirm({
      title: emp ? 'Simpan perubahan karyawan?' : 'Tambah karyawan baru?',
      message: emp
        ? `Data ${emp.name} akan diperbarui.${wageChanged ? `\nGaji harian berubah menjadi ${rupiah(Number(f.dailyWage))} dan memengaruhi hitungan gaji bulan yang belum dikunci.` : ''}${f.password ? '\nKata sandi karyawan akan diganti.' : ''}`
        : `${f.name || 'Karyawan'} akan dibuat dengan gaji harian ${rupiah(Number(f.dailyWage) || 0)}.`,
      tone: 'primary',
      confirmLabel: 'Ya, simpan',
      icon: Save,
    });
    if (!ok) return;
    setBusy(true);
    const body = { name: f.name, dailyWage: Number(f.dailyWage), phone: f.phone };
    if (f.password) body.password = f.password;
    try {
      if (emp) await send('put', `/employees/${emp.id}`, body);
      else await send('post', '/employees', { ...body, username: f.username });
      toast.success(emp ? 'Data karyawan disimpan.' : 'Karyawan ditambahkan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={emp ? 'Ubah karyawan' : 'Tambah karyawan'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama" htmlFor="en" error={err.name}>
          <input id="en" className="input" value={f.name} onChange={set('name')} />
        </Field>
        <Field
          label="Username"
          htmlFor="eu"
          error={err.username}
          hint="Huruf kecil, angka, titik, strip."
        >
          <input
            id="eu"
            className="input"
            value={f.username}
            onChange={set('username')}
            disabled={!!emp}
            autoCapitalize="none"
          />
        </Field>
        <Field
          label="Gaji harian (Rp)"
          htmlFor="eg"
          error={err.dailyWage}
          hint="Gaji bulan = gaji harian × jumlah hari terjadwal."
        >
          <input
            id="eg"
            type="number"
            min="0"
            className="input"
            value={f.dailyWage}
            onChange={set('dailyWage')}
          />
        </Field>
        <Field label="Telepon (opsional)" htmlFor="ep" error={err.phone}>
          <input id="ep" className="input" value={f.phone} onChange={set('phone')} />
        </Field>
        <Field
          label={emp ? 'Kata sandi baru (kosongkan jika tidak diganti)' : 'Kata sandi'}
          htmlFor="ew"
          error={err.password}
          hint="Minimal 8 karakter."
        >
          <input
            id="ew"
            type="password"
            autoComplete="new-password"
            className="input"
            value={f.password}
            onChange={set('password')}
          />
        </Field>
        <Button type="submit" variant="primary" icon={Save} loading={busy} className="w-full">
          Simpan
        </Button>
      </form>
    </Modal>
  );
}
