import { useState } from 'react';
import { Alert, Button, Field, Modal } from './ui';
import { errorMessage, fieldErrors, send } from '../lib/api';
import { useToast } from '../lib/contexts';

export default function ChangePassword({ open, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({ form: '' });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr({ form: '' });
    try {
      await send('post', '/auth/change-password', f);
      toast.success('Kata sandi berhasil diganti.');
      setF({ currentPassword: '', newPassword: '' });
      onClose();
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Ganti kata sandi">
      <form onSubmit={submit} className="space-y-4">
        {err.form && <Alert>{err.form}</Alert>}
        <Field label="Kata sandi lama" htmlFor="cp-old" error={err.currentPassword}>
          <input
            id="cp-old"
            type="password"
            autoComplete="current-password"
            className="input"
            value={f.currentPassword}
            onChange={(e) => setF({ ...f, currentPassword: e.target.value })}
            required
          />
        </Field>
        <Field
          label="Kata sandi baru"
          htmlFor="cp-new"
          hint="Minimal 8 karakter."
          error={err.newPassword}
        >
          <input
            id="cp-new"
            type="password"
            autoComplete="new-password"
            minLength={8}
            className="input"
            value={f.newPassword}
            onChange={(e) => setF({ ...f, newPassword: e.target.value })}
            required
          />
        </Field>
        <Button type="submit" variant="primary" loading={busy} className="w-full">
          Simpan kata sandi
        </Button>
      </form>
    </Modal>
  );
}
