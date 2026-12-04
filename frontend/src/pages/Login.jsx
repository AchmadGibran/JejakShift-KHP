import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ClipboardList, Coffee, LogIn, Receipt, Smartphone } from 'lucide-react';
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
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-ink via-[#2a1d14] to-brand p-8 text-white md:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand/30 blur-3xl" aria-hidden />
        <p className="relative flex items-center gap-2 text-sm font-semibold text-white/70"><Coffee className="h-4 w-4" aria-hidden />Bontang, Kalimantan Timur</p>
        <div className="relative my-16 md:my-0">
          <h1 className="text-5xl font-extrabold leading-[1.02] sm:text-7xl">Hitam<br />Putih.</h1>
          <p className="mt-5 max-w-sm text-lg text-white/75">Presensi dari ponsel, potongan terhitung sesuai aturan kedai.</p>
          <ul className="mt-8 space-y-3 text-sm text-white/85">
            {[[Smartphone, 'Presensi masuk & keluar dari ponsel'], [ClipboardList, 'Izin, sakit, dan kasbon dalam satu daftar'], [Receipt, 'Slip gaji otomatis tiap bulan']].map(([I, l]) => (
              <li key={l} className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10"><I className="h-4 w-4" aria-hidden /></span>{l}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">Prototype capstone Asah 2026 · tim A26-CS275</p>
      </section>
      <section className="flex items-center justify-center bg-wash p-6 md:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-card sm:p-8" noValidate>
          <div><h2 className="text-2xl font-bold">Selamat datang</h2><p className="mt-1 text-sm text-mute">Masuk untuk membuka aplikasi.</p></div>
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
              <div className="mt-2 flex flex-wrap gap-2">{DEMO.map((d) => <button type="button" key={d} onClick={() => setF({ ...f, username: d })} className="min-h-[40px] rounded-xl border border-line bg-white px-3 text-sm font-medium transition hover:border-accent hover:text-accent">{d}</button>)}</div>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
