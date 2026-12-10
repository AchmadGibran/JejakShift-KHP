import { useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import { Alert, Button, Field, Modal, useConfirm } from '../../../components/ui';
import { useToast } from '../../../lib/contexts';
import { errorMessage, fieldErrors, send } from '../../../lib/api';

/** Formulir tambah/ubah shift. */
export default function ShiftForm({ shift, onClose, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({
    name: shift?.name || '',
    startTime: shift?.startTime || '08:00',
    endTime: shift?.endTime || '16:00',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  async function submit(e) {
    e.preventDefault();
    setErr({});
    if (
      !(await confirm({
        title: shift ? 'Simpan perubahan shift?' : 'Tambah shift baru?',
        message: shift
          ? 'Perubahan jam berlaku untuk seluruh jadwal yang memakai shift ini, termasuk hitungan keterlambatan berikutnya.'
          : '',
        tone: 'primary',
        confirmLabel: 'Ya, simpan',
        icon: Save,
      }))
    )
      return;
    setBusy(true);
    try {
      await send(shift ? 'put' : 'post', shift ? `/shifts/${shift.id}` : '/shifts', f);
      toast.success('Shift disimpan.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !(await confirm({
        title: `Hapus shift ${shift.name} permanen?`,
        message:
          'Hanya bisa jika shift belum pernah dipakai. Jika sudah punya riwayat, gunakan “Nonaktifkan”.',
        tone: 'danger',
        confirmLabel: 'Ya, hapus',
        icon: Trash2,
      }))
    )
      return;
    setBusy(true);
    try {
      await send('delete', `/shifts/${shift.id}`);
      toast.success('Shift dihapus.');
      onDone();
      onClose();
    } catch (x) {
      setErr({ form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={shift ? 'Ubah shift' : 'Tambah shift'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Nama shift" htmlFor="sn" error={err.name}>
          <input
            id="sn"
            className="input"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam mulai" htmlFor="ss" error={err.startTime}>
            <input
              id="ss"
              type="time"
              className="input"
              value={f.startTime}
              onChange={(e) => setF({ ...f, startTime: e.target.value })}
            />
          </Field>
          <Field
            label="Jam selesai"
            htmlFor="se"
            error={err.endTime}
            hint={
              f.endTime && f.endTime <= f.startTime
                ? 'Berakhir keesokan harinya.'
                : 'Shift malam? Isi jam selesai, mis. 01:00.'
            }
          >
            <input
              id="se"
              type="time"
              className="input"
              value={f.endTime}
              onChange={(e) => setF({ ...f, endTime: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" icon={Save} loading={busy} className="flex-1">
            Simpan
          </Button>
          {shift && (
            <Button variant="danger" icon={Trash2} onClick={remove} disabled={busy}>
              Hapus
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
