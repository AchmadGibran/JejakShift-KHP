import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { SESSION_EXPIRED_EVENT, api, get, send } from './api';

/* ---------- Auth ---------- */
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Alasan sesi berakhir (mis. akun dipakai di perangkat lain), ditampilkan di halaman Masuk.
  const [notice, setNotice] = useState(null);

  // Sesi ada di cookie httpOnly; satu-satunya cara mengetahuinya adalah bertanya ke server.
  useEffect(() => {
    get('/auth/me')
      .then((r) => setUser(r.data))
      .catch((e) => {
        setUser(null);
        if (e?.response?.data?.error?.code === 'SESSION_REPLACED')
          setNotice(e.response.data.error.message);
      })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const expire = (e) => {
      setNotice(e?.detail || 'Sesi berakhir, silakan masuk lagi.');
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
  }, []);

  const login = useCallback(async (username, password) => {
    const { data } = await send('post', '/auth/login', { username, password });
    setNotice(null);
    setUser(data.user);
    return data.user;
  }, []);
  const logout = useCallback(async () => {
    await send('post', '/auth/logout').catch(() => {});
    setNotice(null);
    setUser(null);
  }, []);
  const value = useMemo(
    () => ({ user, loading, notice, login, logout }),
    [user, loading, notice, login, logout],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/* ---------- Toast ---------- */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

const TOAST_TONE = {
  success: ['bg-accent text-on-accent', CheckCircle2],
  error: ['bg-danger text-on-danger', XCircle],
  info: ['bg-ink text-paper', Info],
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((tone, text) => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => [...list, { id, tone, text }]);
    setTimeout(
      () => setItems((list) => list.filter((item) => item.id !== id)),
      tone === 'error' ? 7000 : 4000,
    );
  }, []);
  const toast = useMemo(
    () => ({
      success: (text) => push('success', text),
      error: (text) => push('error', text),
      info: (text) => push('info', text),
    }),
    [push],
  );
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-3"
      >
        {items.map((item) => {
          const [bg, Icon] = TOAST_TONE[item.tone];
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex max-w-md animate-toast-in items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-pop ${bg}`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {item.text}
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Status server & mode demo (hosting gratis bisa "tidur") ---------- */
const MetaCtx = createContext({ demo: false });
export const useMeta = () => useContext(MetaCtx);

export function MetaProvider({ children }) {
  const [state, setState] = useState('checking'); // checking | waking | ready | down
  const [meta, setMeta] = useState({ demo: false });
  const run = useCallback(() => {
    setState('checking');
    const timer = setTimeout(() => setState((s) => (s === 'checking' ? 'waking' : s)), 2000);
    api
      .get('/health', { timeout: 90000 })
      .then((r) => {
        setMeta(r.data.data || {});
        setState('ready');
      })
      .catch((e) => {
        if (e.response) {
          setMeta(e.response.data?.data || {});
          setState('ready');
        } else setState('down');
      })
      .finally(() => clearTimeout(timer));
  }, []);
  useEffect(() => {
    run();
  }, [run]);

  if (state === 'checking') return <div className="min-h-screen bg-wash" aria-busy="true" />;
  if (state === 'waking' || state === 'down') {
    const waking = state === 'waking';
    return (
      <main className="grid min-h-screen place-items-center bg-chrome p-6 text-white">
        <div className="max-w-sm text-center">
          <div className="tiles mx-auto mb-8 h-3 w-24 rounded-sm" aria-hidden />
          <h1 className="text-2xl">
            {waking ? 'Menyiapkan server…' : 'Server belum bisa dihubungi'}
          </h1>
          <p className="mt-3 text-white/70">
            {waking
              ? 'Saat pertama dibuka, server perlu waktu sebentar. Mohon tunggu.'
              : 'Periksa koneksi internet, lalu coba lagi.'}
          </p>
          {waking ? (
            <div className="mx-auto mt-6 h-1 w-40 overflow-hidden rounded bg-white/20">
              <div className="h-full w-1/2 animate-pulse bg-white" />
            </div>
          ) : (
            <button
              onClick={run}
              className="mt-6 min-h-[44px] rounded-xl bg-white px-5 font-semibold text-black"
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
