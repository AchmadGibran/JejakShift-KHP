import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { AlertTriangle, CheckCircle2, Inbox, Loader2, Save, Trash2, X } from 'lucide-react';

export const cx = (...a) => a.filter(Boolean).join(' ');

/* Warna tombol mengikuti maksud: hijau = simpan/setuju, biru = ubah/rincian, kuning = perhatian,
   merah = hapus/tolak/nonaktifkan, gelap = aksi netral utama, putih = sekunder. */
const VARIANT = {
  primary: 'bg-ink text-paper hover:bg-ink/80',
  dark: 'bg-ink text-paper hover:bg-ink/80',
  success: 'bg-accent text-on-accent hover:bg-accent/90',
  light: 'bg-white text-black hover:bg-white/85',
  secondary: 'border border-line bg-paper text-ink hover:border-ink hover:bg-wash',
  ghost: 'text-ink hover:bg-wash',
  edit: 'bg-info-soft text-info hover:bg-info hover:text-on-info',
  warn: 'bg-warn-soft text-warn hover:bg-warn hover:text-on-warn',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-on-danger',
  dangerSolid: 'bg-danger text-on-danger hover:bg-danger/90',
};

export function Button({ variant = 'dark', size, icon: Icon, loading = false, disabled, className, children, type = 'button', ...rest }) {
  return (
    <button
      type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        size === 'sm' ? 'min-h-[36px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm', VARIANT[variant], className)}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
      {loading ? 'Memproses…' : children}
    </button>
  );
}

export const Spinner = ({ label = 'Memuat…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-12 text-mute"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />{label}</div>
);

export const Card = ({ className, children, ...r }) => <section className={cx('rounded-2xl border border-line/80 bg-paper p-4 shadow-card sm:p-5', className)} {...r}>{children}</section>;

const TONE = {
  neutral: 'bg-wash text-ink', info: 'bg-info-soft text-info', success: 'bg-accent-soft text-accent-dark', warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger', dark: 'bg-ink text-paper', brand: 'bg-brand-soft text-brand',
};
const DOT = { neutral: 'bg-mute', info: 'bg-info', success: 'bg-accent', warn: 'bg-warn', danger: 'bg-danger', dark: 'bg-paper', brand: 'bg-brand' };
export const Badge = ({ tone = 'neutral', dot, children }) => (
  <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', TONE[tone])}>
    {dot && <span className={cx('h-1.5 w-1.5 rounded-full', DOT[tone])} aria-hidden />}{children}
  </span>
);

export const EmptyState = ({ title, text, action }) => (
  <div className="rounded-2xl border border-dashed border-line bg-white/60 px-4 py-10 text-center">
    <Inbox className="mx-auto mb-2 h-8 w-8 text-mute/60" aria-hidden />
    <p className="font-semibold">{title}</p>
    {text && <p className="mx-auto mt-1 max-w-sm text-sm text-mute">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-6 text-center">
    <p className="font-semibold text-danger">{message || 'Gagal memuat data.'}</p>
    {onRetry && <Button variant="secondary" className="mt-3" onClick={onRetry}>Coba lagi</Button>}
  </div>
);

export const Alert = ({ tone = 'danger', children }) => (
  <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-xl px-3.5 py-2.5 text-sm', TONE[tone])}>{children}</div>
);

export function Field({ label, error, hint, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-mute">{hint}</p>}
      {error && <p className="mt-1 text-sm font-medium text-danger" role="alert">{error}</p>}
    </div>
  );
}

export const PageHeader = ({ title, subtitle, actions, back }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div>{back}<h1 className="font-light tracking-tight text-3xl sm:text-4xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}</div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Pemilih bulan lintas browser (tidak bergantung pada input type="month" yang tak didukung Safari desktop). */
export function MonthPicker({ value, onChange, label = 'Bulan' }) {
  const [y, m] = value.split('-').map(Number);
  const cy = new Date().getFullYear();
  const years = [...new Set([cy - 3, cy - 2, cy - 1, cy, cy + 1, y])].sort();
  const set = (yy, mm) => onChange(`${yy}-${String(mm).padStart(2, '0')}`);
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <select aria-label={`${label}: bulan`} className="input w-auto" value={m} onChange={(e) => set(y, Number(e.target.value))}>
        {BULAN.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
      </select>
      <select aria-label={`${label}: tahun`} className="input w-auto" value={y} onChange={(e) => set(Number(e.target.value), m)}>
        {years.map((yy) => <option key={yy} value={yy}>{yy}</option>)}
      </select>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, z = 'z-50' }) {
  return (
    <Dialog open={open} onClose={onClose} className={cx('relative', z)}>
      <div className="fixed inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" aria-hidden />
      <div className="fixed inset-0 flex items-end justify-center overflow-y-auto sm:items-center sm:p-4">
        <DialogPanel className={cx('max-h-[92vh] w-full animate-pop overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-pop sm:rounded-3xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-lg')}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <DialogTitle className="font-display text-xl font-bold">{title}</DialogTitle>
            <button onClick={onClose} aria-label="Tutup" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute transition hover:bg-wash hover:text-ink"><X className="h-5 w-5" /></button>
          </div>
          {children}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

/* ---------- Konfirmasi tindakan penting ---------- */
const CONFIRM_TONE = {
  danger: { ring: 'bg-danger-soft text-danger', btn: 'dangerSolid', icon: Trash2 },
  warn: { ring: 'bg-warn-soft text-warn', btn: 'primary', icon: AlertTriangle },
  primary: { ring: 'bg-wash text-ink', btn: 'primary', icon: Save },
  success: { ring: 'bg-accent-soft text-accent-dark', btn: 'success', icon: CheckCircle2 },
};

const ConfirmCtx = createContext(() => Promise.resolve(true));
/** const confirm = useConfirm(); if (!(await confirm({ title, message, tone, confirmLabel, icon }))) return; */
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }) {
  const [cfg, setCfg] = useState(null);
  const resolver = useRef(null);
  const confirm = useCallback((opts) => new Promise((resolve) => { resolver.current = resolve; setCfg(opts); }), []);
  const close = (v) => { resolver.current?.(v); resolver.current = null; setCfg(null); };
  const tone = CONFIRM_TONE[cfg?.tone || 'primary'];
  const Icon = cfg?.icon || tone.icon;
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Dialog open={!!cfg} onClose={() => close(false)} className="relative z-[70]">
        <div className="fixed inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" aria-hidden />
        <div className="fixed inset-0 flex items-end justify-center p-3 sm:items-center">
          <DialogPanel className="w-full max-w-md animate-pop rounded-3xl bg-paper p-6 text-center shadow-pop">
            {cfg && <>
              <div className={cx('mx-auto grid h-14 w-14 place-items-center rounded-full', tone.ring)}><Icon className="h-7 w-7" aria-hidden /></div>
              <DialogTitle className="mt-4 font-display text-xl font-bold">{cfg.title}</DialogTitle>
              {cfg.message && <p className="mt-2 whitespace-pre-line text-sm text-mute">{cfg.message}</p>}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={() => close(false)}>{cfg.cancelLabel || 'Batal'}</Button>
                <Button variant={tone.btn} onClick={() => close(true)}>{cfg.confirmLabel || 'Ya, lanjutkan'}</Button>
              </div>
            </>}
          </DialogPanel>
        </div>
      </Dialog>
    </ConfirmCtx.Provider>
  );
}

const STATUS_TONE = { pending: 'warn', approved: 'success', rejected: 'danger', cancelled: 'neutral' };
export const RequestStatusBadge = ({ status, labels }) => <Badge tone={STATUS_TONE[status]} dot>{labels[status]}</Badge>;
