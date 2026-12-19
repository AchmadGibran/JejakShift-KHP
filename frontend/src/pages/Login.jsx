import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { Alert, Button, Field } from '../components/ui';
import { useAuth, useMeta } from '../lib/contexts';
import { errorMessage, fieldErrors } from '../lib/api';

const DEMO_ACCOUNTS = ['owner', 'raka', 'sari', 'apridho', 'gibran', 'taroqi'];

export default function Login() {
  const { user, login, notice } = useAuth();
  const { demo } = useMeta();
  const [form, setForm] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  if (user) return <Navigate to={user.role === 'owner' ? '/owner' : '/app'} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr({});
    try {
      await login(form.username.trim(), form.password);
    } catch (x) {
      setErr({ ...fieldErrors(x), form: errorMessage(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen md:grid-cols-[1.1fr_1fr]">
      <section className="relative flex min-h-[260px] flex-col items-center justify-center overflow-hidden bg-chrome px-8 pb-14 pt-10 text-white md:min-h-screen">
        <Logo light size="xl" />
        <p className="mt-8 max-w-xs text-center text-base text-white/70">
          Presensi dan gaji karyawan Kedai Hitam Putih, Bontang.
        </p>
        <div className="tiles tiles-lg absolute inset-x-0 bottom-0 h-6 md:h-11" aria-hidden />
      </section>

      <section className="relative flex items-start justify-center bg-wash p-5 sm:p-8 md:items-center md:p-12">
        <div className="absolute right-3 top-3">
          <ThemeToggle />
        </div>
        <form
          onSubmit={submit}
          className="-mt-10 w-full max-w-sm space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-lift sm:p-8 md:mt-0"
          noValidate
        >
          <div>
            <h1 className="text-3xl font-light tracking-tight">Masuk</h1>
            <p className="mt-1 text-sm text-mute">Pakai username dan kata sandi dari owner.</p>
          </div>
          {err.form ? <Alert>{err.form}</Alert> : notice && <Alert tone="warn">{notice}</Alert>}
          <Field label="Username" htmlFor="u" error={err.username}>
            <input
              id="u"
              className="input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </Field>
          <Field label="Kata sandi" htmlFor="p" error={err.password}>
            <input
              id="p"
              type="password"
              className="input"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon={LogIn}
            loading={busy}
            className="w-full"
          >
            Masuk
          </Button>
          {demo && (
            <div className="border-t border-line pt-4 text-sm">
              <p className="font-semibold">Akun demo</p>
              <p className="mt-0.5 text-mute">
                Ketuk nama untuk mengisi username. Kata sandi diberikan tim.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((name) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => setForm({ ...form, username: name })}
                    className="min-h-[40px] rounded-full border border-line bg-paper px-4 text-sm font-medium transition hover:border-ink"
                  >
                    {name}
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
