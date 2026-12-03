import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, get, send, tokenStore } from './api';

/* ---------- Auth ---------- */
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    get('/auth/me')
      .then((r) => setUser(r.data))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const h = () => setUser(null);
    window.addEventListener('khp:logout', h);
    return () => window.removeEventListener('khp:logout', h);
  }, []);

  const login = useCallback(async (username, password) => {
    const { data } = await send('post', '/auth/login', { username, password });
    tokenStore.set(data.token);
    setUser(data.user);
    return data.user;
  }, []);
  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);
  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/* ---------- Toast ---------- */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((tone, text) => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, tone, text }]);
    setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), tone === 'error' ? 7000 : 4000);
  }, []);
  const api2 = useMemo(
    () => ({
      success: (t) => push('success', t),
      error: (t) => push('error', t),
      info: (t) => push('info', t),
    }),
    [push],
  );
  const tone = {
    success: 'bg-accent text-white',
    error: 'bg-danger text-white',
    info: 'bg-ink text-white',
  };
  return (
    <ToastCtx.Provider value={api2}>
      {children}
      <div
        aria-live="polite"
        className="fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 pointer-events-none"
      >
        {items.map((i) => (
          <div
            key={i.id}
            role="status"
            className={`pointer-events-auto max-w-md rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${tone[i.tone]}`}
          >
            {i.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Server wake & meta (hosting gratis bisa tidur) ---------- */
const MetaCtx = createContext({ demo: true });
export const useMeta = () => useContext(MetaCtx);

export function MetaProvider({ children }) {
  const [state, setState] = useState('checking'); // checking | waking | ready | down
  const [meta, setMeta] = useState({ demo: true });
  const run = useCallback(() => {
    setState('checking');
    const t = setTimeout(() => setState((s) => (s === 'checking' ? 'waking' : s)), 2000);
    api
      .get('/health', { timeout: 90000 })
      .then((r) => {
        setMeta(r.data.data || { demo: true });
        setState('ready');
      })
      .catch((e) => {
        if (e.response) {
          setMeta(e.response.data?.data || { demo: true });
          setState('ready');
        } else setState('down');
      })
      .finally(() => clearTimeout(t));
  }, []);
  useEffect(() => {
    run();
  }, [run]);

  if (state === 'checking') return <div className="min-h-screen bg-white" aria-busy="true" />;
  if (state === 'waking' || state === 'down') {
    return (
      <main className="min-h-screen grid place-items-center bg-ink p-6 text-white">
        <div className="max-w-sm text-center">
          <h1 className="text-2xl font-bold">
            {state === 'waking' ? 'Menyiapkan server…' : 'Server belum bisa dihubungi'}
          </h1>
          <p className="mt-3 text-white/70">
            {state === 'waking'
              ? 'Layanan gratis perlu waktu untuk bangun saat pertama dibuka. Biasanya 30–60 detik, mohon tunggu.'
              : 'Periksa koneksi internetmu, lalu coba lagi.'}
          </p>
          {state === 'waking' ? (
            <div className="mx-auto mt-6 h-1 w-40 overflow-hidden rounded bg-white/20">
              <div className="h-full w-1/2 animate-pulse bg-white" />
            </div>
          ) : (
            <button
              onClick={run}
              className="mt-6 min-h-[44px] rounded-lg bg-white px-5 font-semibold text-ink"
            >
              Coba lagi
            </button>
          )}
        </div>
      </main>
    );
  }
  return <MetaCtx.Provider value={meta}>{children}</MetaCtx.Provider>;
}
