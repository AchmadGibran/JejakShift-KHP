import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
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
    e.preventDefault(); setBusy(true); setErr({});
    try { await login(f.username.trim(), f.password); } catch (x) { setErr({ ...fieldErrors(x), form: errorMessage(x) }); } finally { setBusy(false); }
  }
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="flex min-h-[300px] flex-col items-center justify-center bg-chrome p-8 text-white md:min-h-screen">
        <Logo light size="xl" />
        <p className="mt-10 max-w-xs text-center text-base text-white/70">Presensi dan gaji karyawan Kedai Hitam Putih, Bontang.</p>
      </section>
      <section className="relative flex items-center justify-center bg-wash p-6 md:p-12">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-paper p-6 sm:p-8" noValidate>
          <div><h2 className="text-3xl font-light tracking-tight">Masuk</h2><p className="mt-1 text-sm text-mute">Pakai username dan kata sandi dari owner.</p></div>
          {err.form && <Alert>{err.form}</Alert>}
          <Field label="Username" htmlFor="u" error={err.username}>
            <input id="u" className="input" autoComplete="username" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
          </Field>
          <Field label="Kata sandi" htmlFor="p" error={err.password}>
            <input id="p" type="password" className="input" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          </Field>
          <Button type="submit" variant="primary" icon={LogIn} loading={busy} className="w-full">Masuk</Button>
          {demo && (
            <div className="rounded-2xl bg-wash p-3 text-sm">
              <p className="font-semibold">Akun demo (DATA CONTOH)</p>
              <p className="mt-0.5 text-mute">Ketuk untuk mengisi username. Kata sandi diberikan tim.</p>
              <div className="mt-2 flex flex-wrap gap-2">{DEMO.map((d) => <button type="button" key={d} onClick={() => setF({ ...f, username: d })} className="min-h-[40px] rounded-xl border border-line bg-paper px-3 text-sm font-medium transition hover:border-accent hover:text-accent">{d}</button>)}</div>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
