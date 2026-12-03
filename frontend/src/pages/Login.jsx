import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Alert, Button, Field } from '../components/ui';
import { useAuth, useMeta } from '../lib/contexts';
import { errorMessage, fieldErrors } from '../lib/api';

const DEMO = ['owner', 'raka', 'sari', 'dimas', 'nia', 'bayu'];

export default function Login() {
  const { user, login } = useAuth();
  const { demo } = useMeta();
  const [f, setF] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  if (user) return <Navigate to={user.role === 'owner' ? '/owner' : '/app'} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr({});
    try {
      await login(f.username.trim(), f.password);
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="flex flex-col justify-between bg-ink p-8 text-white md:p-12">
        <p className="text-sm font-semibold text-white/60">Bontang, Kalimantan Timur</p>
        <div className="my-16 md:my-0">
          <h1 className="text-5xl font-extrabold leading-[1.02] sm:text-7xl">
            Hitam
            <br />
            Putih.
          </h1>
          <p className="mt-5 max-w-sm text-lg text-white/70">
            Presensi dari ponsel, potongan terhitung sesuai aturan kedai.
          </p>
          <ul className="mt-8 space-y-2 text-sm text-white/80">
            <li>— Presensi masuk &amp; keluar dari ponsel</li>
            <li>— Izin, sakit, dan kasbon dalam satu daftar</li>
            <li>— Slip gaji otomatis tiap bulan</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">Prototype capstone Asah 2026 · tim A26-CS275</p>
      </section>
      <section className="flex items-center justify-center p-6 md:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4" noValidate>
          <h2 className="text-2xl font-bold">Masuk</h2>
          {err.form && <Alert>{err.form}</Alert>}
          <Field label="Username" htmlFor="u" error={err.username}>
            <input
              id="u"
              className="input"
              autoComplete="username"
              autoCapitalize="none"
              value={f.username}
              onChange={(e) => setF({ ...f, username: e.target.value })}
              required
            />
          </Field>
          <Field label="Kata sandi" htmlFor="p" error={err.password}>
            <input
              id="p"
              type="password"
              className="input"
              autoComplete="current-password"
              value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })}
              required
            />
          </Field>
          <Button type="submit" variant="primary" loading={busy} className="w-full">
            Masuk
          </Button>
          {demo && (
            <div className="rounded-lg bg-wash p-3 text-sm">
              <p className="font-semibold">Akun demo (DATA CONTOH)</p>
              <p className="mt-0.5 text-mute">
                Ketuk untuk mengisi username. Kata sandi diberikan tim.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEMO.map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => setF({ ...f, username: d })}
                    className="min-h-[44px] rounded-lg border border-ink/30 bg-white px-3 font-medium hover:bg-white/60"
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
