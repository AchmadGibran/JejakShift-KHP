import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Inbox,
  Loader2,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { MONTHS } from '../lib/format';

export const cx = (...classes) => classes.filter(Boolean).join(' ');

/* Warna tombol mengikuti maksud: hijau = setuju/aktifkan, biru = ubah/rincian, kuning = perhatian,
   merah = hapus/tolak/nonaktifkan, hitam = aksi utama, putih bergaris = sekunder. */
const VARIANT = {
  primary: 'bg-ink text-paper shadow-lift hover:bg-ink/85',
  dark: 'bg-ink text-paper hover:bg-ink/85',
  success: 'bg-accent text-on-accent hover:bg-accent/90',
  secondary: 'border border-line bg-paper text-ink hover:border-ink',
  ghost: 'text-ink hover:bg-wash',
  edit: 'bg-info-soft text-info hover:bg-info hover:text-on-info',
  view: 'bg-accent-soft text-accent-dark hover:bg-accent hover:text-on-accent',
  warn: 'bg-warn-soft text-warn hover:bg-warn hover:text-on-warn',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-on-danger',
  dangerSolid: 'bg-danger text-on-danger hover:bg-danger/90',
};
const SIZE = {
  sm: 'min-h-[36px] px-3 text-xs',
  md: 'min-h-[44px] px-4 text-sm',
  lg: 'min-h-[56px] px-5 text-base',
};

export const buttonClass = (variant = 'dark', size = 'md', className) =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
    SIZE[size],
    VARIANT[variant],
    className,
  );

export function Button({
  variant = 'dark',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />
      )}
      {loading ? 'Memproses…' : children}
    </button>
  );
}

/** Tautan yang tampil seperti tombol (navigasi tetap memakai <a>, bukan <button>). */
export const ButtonLink = ({
  to,
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className,
  children,
  ...rest
}) => (
  <Link to={to} className={buttonClass(variant, size, className)} {...rest}>
    {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
    {children}
  </Link>
);

export const Spinner = ({ label = 'Memuat…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-12 text-mute">
    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
    {label}
  </div>
);

export const Card = ({ className, children, as: Tag = 'section', ...rest }) => (
  <Tag className={cx('rounded-2xl border border-line bg-paper p-4 sm:p-5', className)} {...rest}>
    {children}
  </Tag>
);

/** Judul panel dengan aksi opsional di kanan. */
export const CardHeader = ({ title, action, hint }) => (
  <div className="mb-3 flex items-start justify-between gap-3">
    <div>
      <h2 className="text-lg">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-mute">{hint}</p>}
    </div>
    {action}
  </div>
);

const TONE = {
  neutral: 'bg-wash text-ink',
  info: 'bg-info-soft text-info',
  success: 'bg-accent-soft text-accent-dark',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  dark: 'bg-ink text-paper',
  brand: 'bg-brand-soft text-ink',
};
const DOT = {
  neutral: 'bg-mute',
  info: 'bg-info',
  success: 'bg-accent',
  warn: 'bg-warn',
  danger: 'bg-danger',
  dark: 'bg-paper',
  brand: 'bg-ink',
};

export const Badge = ({ tone = 'neutral', dot, children, className }) => (
  <span
    className={cx(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
      TONE[tone],
      className,
    )}
  >
    {dot && <span className={cx('h-1.5 w-1.5 rounded-full', DOT[tone])} aria-hidden />}
    {children}
  </span>
);

export const EmptyState = ({ title, text, action }) => (
  <div className="rounded-2xl border border-dashed border-line bg-paper/60 px-4 py-10 text-center">
    <Inbox className="mx-auto mb-2 h-8 w-8 text-mute/60" aria-hidden />
    <p className="font-semibold">{title}</p>
    {text && <p className="mx-auto mt-1 max-w-sm text-sm text-mute">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div
    role="alert"
    className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-6 text-center"
  >
    <p className="font-semibold text-danger">{message || 'Gagal memuat data.'}</p>
    {onRetry && (
      <Button variant="secondary" className="mt-3" onClick={onRetry}>
        Coba lagi
      </Button>
    )}
  </div>
);

export const Alert = ({ tone = 'danger', icon: Icon, className, children }) => (
  <div
    role={tone === 'danger' ? 'alert' : 'status'}
    className={cx('flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm', TONE[tone], className)}
  >
    {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
    <div className="min-w-0">{children}</div>
  </div>
);

/** Penjelasan yang bisa dibuka bila perlu, agar layar tidak penuh teks. */
export const Help = ({ title, children, className }) => (
  <details className={cx('group rounded-xl border border-line bg-paper text-sm', className)}>
    <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 font-medium text-mute hover:text-ink">
      <CircleHelp className="h-4 w-4 shrink-0" aria-hidden />
      {title}
    </summary>
    <div className="space-y-1.5 border-t border-line px-3 py-3 text-mute">{children}</div>
  </details>
);

export function Field({ label, error, hint, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-mute">{hint}</p>}
      {error && (
        <p className="mt-1 text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const PageHeader = ({ title, subtitle, actions, back }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      {back}
      <h1 className="text-[1.75rem] font-light leading-tight tracking-tight sm:text-4xl">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
    </div>
    {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
  </div>
);

/** Angka ringkas yang bisa ditekan untuk membuka halaman terkait. */
export const StatTile = ({ to, icon: Icon, label, value, sub, tone }) => (
  <Link
    to={to}
    className={cx(
      'group flex flex-col rounded-2xl border bg-paper p-4 transition hover:-translate-y-0.5 hover:shadow-lift',
      tone === 'alert' ? 'border-ink' : 'border-line',
    )}
  >
    <span className="flex items-center justify-between gap-2 text-sm font-medium text-mute">
      {label}
      {Icon && (
        <span
          className={cx(
            'grid h-8 w-8 place-items-center rounded-lg',
            tone === 'alert' ? 'bg-ink text-paper' : 'bg-wash text-ink',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      )}
    </span>
    <span className="numeral mt-2 text-3xl sm:text-4xl">{value}</span>
    {sub && <span className="mt-1 text-xs text-mute">{sub}</span>}
  </Link>
);

/** Tab berbentuk tombol bersebelahan. */
export function Segmented({ value, onChange, options, label }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex w-full rounded-xl border border-line bg-paper p-1 sm:inline-flex sm:w-auto"
    >
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={cx(
            'min-h-[40px] flex-1 rounded-lg px-4 text-sm font-semibold transition sm:flex-none',
            value === key ? 'bg-ink text-paper' : 'text-mute hover:text-ink',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Pemilih bulan lintas browser: tombol sebelum/berikut + pilihan bulan & tahun (Safari desktop tak punya input month). */
export function MonthPicker({ value, onChange, label = 'Bulan' }) {
  const [y, m] = value.split('-').map(Number);
  const currentYear = new Date().getFullYear();
  const years = [
    ...new Set([currentYear - 2, currentYear - 1, currentYear, currentYear + 1, y]),
  ].sort();
  const set = (yy, mm) => onChange(`${yy}-${String(mm).padStart(2, '0')}`);
  const arrow =
    'grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-paper text-mute transition hover:border-ink hover:text-ink';
  return (
    <div className="flex w-full items-center gap-1.5 sm:w-auto" role="group" aria-label={label}>
      <button
        type="button"
        className={arrow}
        onClick={() => onChange(shiftMonth(value, -1))}
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </button>
      <select
        aria-label={`${label}: bulan`}
        className="input min-w-0 flex-1 pr-8 sm:w-44 sm:flex-none"
        value={m}
        onChange={(e) => set(y, Number(e.target.value))}
      >
        {MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: tahun`}
        className="input w-[6.5rem] shrink-0 pr-8"
        value={y}
        onChange={(e) => set(Number(e.target.value), m)}
      >
        {years.map((yy) => (
          <option key={yy} value={yy}>
            {yy}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={arrow}
        onClick={() => onChange(shiftMonth(value, 1))}
        aria-label="Bulan berikutnya"
      >
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, z = 'z-50' }) {
  return (
    <Dialog open={open} onClose={onClose} className={cx('relative', z)}>
      <div className="fixed inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" aria-hidden />
      <div className="fixed inset-0 flex items-end justify-center overflow-y-auto sm:items-center sm:p-4">
        <DialogPanel
          className={cx(
            'max-h-[92vh] w-full animate-pop overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-pop sm:rounded-3xl',
            wide ? 'sm:max-w-4xl' : 'sm:max-w-lg',
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <DialogTitle className="font-display text-xl font-medium">{title}</DialogTitle>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute transition hover:bg-wash hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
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
  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setCfg(opts);
      }),
    [],
  );
  const close = (answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setCfg(null);
  };
  const tone = CONFIRM_TONE[cfg?.tone || 'primary'];
  const Icon = cfg?.icon || tone.icon;
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Dialog open={!!cfg} onClose={() => close(false)} className="relative z-[70]">
        <div
          className="fixed inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]"
          aria-hidden
        />
        <div className="fixed inset-0 flex items-end justify-center p-3 sm:items-center">
          <DialogPanel className="w-full max-w-md animate-pop rounded-3xl bg-paper p-6 text-center shadow-pop">
            {cfg && (
              <>
                <div
                  className={cx(
                    'mx-auto grid h-14 w-14 place-items-center rounded-full',
                    tone.ring,
                  )}
                >
                  <Icon className="h-7 w-7" aria-hidden />
                </div>
                <DialogTitle className="mt-4 font-display text-xl font-medium">
                  {cfg.title}
                </DialogTitle>
                {cfg.message && (
                  <p className="mt-2 whitespace-pre-line text-sm text-mute">{cfg.message}</p>
                )}
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => close(false)}>
                    {cfg.cancelLabel || 'Batal'}
                  </Button>
                  <Button variant={tone.btn} onClick={() => close(true)}>
                    {cfg.confirmLabel || 'Ya, lanjutkan'}
                  </Button>
                </div>
              </>
            )}
          </DialogPanel>
        </div>
      </Dialog>
    </ConfirmCtx.Provider>
  );
}

const STATUS_TONE = {
  pending: 'warn',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};
export const RequestStatusBadge = ({ status, labels }) => (
  <Badge tone={STATUS_TONE[status]} dot>
    {labels[status]}
  </Badge>
);
