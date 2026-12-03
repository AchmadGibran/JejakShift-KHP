import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Loader2, X } from 'lucide-react';

export const cx = (...a) => a.filter(Boolean).join(' ');

const VARIANT = {
  primary: 'bg-accent text-white hover:bg-accent-dark',
  dark: 'bg-ink text-white hover:bg-ink/85',
  secondary: 'bg-white text-ink border border-ink hover:bg-wash',
  ghost: 'text-ink hover:bg-wash',
  danger: 'bg-white text-danger border border-danger hover:bg-danger-soft',
};

export function Button({
  variant = 'dark',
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
      className={cx(
        'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {loading ? 'Memproses…' : children}
    </button>
  );
}

export const Spinner = ({ label = 'Memuat…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-12 text-mute">
    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
    {label}
  </div>
);

export const Card = ({ className, children, ...r }) => (
  <section className={cx('rounded-xl border border-line bg-white p-4 sm:p-5', className)} {...r}>
    {children}
  </section>
);

const TONE = {
  neutral: 'bg-wash text-ink',
  info: 'bg-wash text-ink',
  success: 'bg-accent-soft text-accent-dark',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  dark: 'bg-ink text-white',
};
export const Badge = ({ tone = 'neutral', children }) => (
  <span
    className={cx(
      'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold',
      TONE[tone],
    )}
  >
    {children}
  </span>
);

export const EmptyState = ({ title, text, action }) => (
  <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center">
    <p className="font-semibold">{title}</p>
    {text && <p className="mx-auto mt-1 max-w-sm text-sm text-mute">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div
    role="alert"
    className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-6 text-center"
  >
    <p className="font-semibold text-danger">{message || 'Gagal memuat data.'}</p>
    {onRetry && (
      <Button variant="secondary" className="mt-3" onClick={onRetry}>
        Coba lagi
      </Button>
    )}
  </div>
);

export const Alert = ({ tone = 'danger', children }) => (
  <div
    role={tone === 'danger' ? 'alert' : 'status'}
    className={cx('rounded-lg px-3 py-2 text-sm', TONE[tone])}
  >
    {children}
  </div>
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

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
/** Pemilih bulan lintas browser (tidak bergantung pada input type="month" yang tak didukung Safari desktop). */
export function MonthPicker({ value, onChange, label = 'Bulan' }) {
  const [y, m] = value.split('-').map(Number);
  const cy = new Date().getFullYear();
  const years = [...new Set([cy - 3, cy - 2, cy - 1, cy, cy + 1, y])].sort();
  const set = (yy, mm) => onChange(`${yy}-${String(mm).padStart(2, '0')}`);
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <select
        aria-label={`${label}: bulan`}
        className="input w-auto"
        value={m}
        onChange={(e) => set(y, Number(e.target.value))}
      >
        {BULAN.map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: tahun`}
        className="input w-auto"
        value={y}
        onChange={(e) => set(Number(e.target.value), m)}
      >
        {years.map((yy) => (
          <option key={yy} value={yy}>
            {yy}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/60" aria-hidden />
      <div className="fixed inset-0 flex items-end justify-center overflow-y-auto sm:items-center sm:p-4">
        <DialogPanel
          className={cx(
            'max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl',
            wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="grid h-11 w-11 place-items-center rounded-lg hover:bg-wash"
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

const STATUS_TONE = {
  pending: 'warn',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};
export const RequestStatusBadge = ({ status, labels }) => (
  <Badge tone={STATUS_TONE[status]}>{labels[status]}</Badge>
);
