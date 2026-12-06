import { useState } from 'react';
import { NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { BookOpen, CalendarDays, ClipboardCheck, FileText, Home, KeyRound, LayoutDashboard, LogOut, Menu, Receipt, Settings, ShieldAlert, Users, X, History, HelpCircle, Wallet } from 'lucide-react';
import { useAuth, useMeta } from '../lib/contexts';
import ChatWidget from './ChatWidget';
import ChangePassword from './Account';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { useConfirm, cx } from './ui';

const DemoBanner = () => {
  const { demo } = useMeta();
  return demo ? <div className="no-print bg-brand px-3 py-2 text-center text-xs font-medium text-white">Mode demonstrasi — seluruh data adalah DATA CONTOH, bukan data asli kedai.</div> : null;
};

const Brand = ({ light }) => <Logo size="sm" light={light} />;
const initials = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function Header({ left, brand }) {
  const { user, logout } = useAuth();
  const confirm = useConfirm();
  const [pw, setPw] = useState(false);
  const out = async () => { if (await confirm({ title: 'Keluar dari akun?', message: 'Kamu perlu masuk lagi untuk membuka aplikasi.', tone: 'warn', confirmLabel: 'Keluar', icon: LogOut })) logout(); };
  return (
    <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-paper px-3 py-2 sm:px-5">
      <div className="flex items-center gap-2">{left}{brand}</div>
      <div className="flex items-center gap-1">
        <span className="mr-1 hidden items-center gap-2 text-sm font-medium sm:flex">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-wash text-xs font-semibold text-ink">{initials(user.name)}</span>{user.name}
        </span>
        <ThemeToggle />
        <button onClick={() => setPw(true)} aria-label="Ganti kata sandi" title="Ganti kata sandi" className="grid h-10 w-10 place-items-center rounded-xl text-mute transition hover:bg-wash hover:text-ink"><KeyRound className="h-5 w-5" /></button>
        <button onClick={out} aria-label="Keluar" title="Keluar" className="grid h-10 w-10 place-items-center rounded-xl text-mute transition hover:bg-danger-soft hover:text-danger"><LogOut className="h-5 w-5" /></button>
      </div>
      <ChangePassword open={pw} onClose={() => setPw(false)} />
    </header>
  );
}

const EMP_NAV = [['/app', 'Beranda', Home, true], ['/app/riwayat', 'Riwayat', History], ['/app/pengajuan', 'Pengajuan', FileText], ['/app/slip', 'Slip', Receipt], ['/app/panduan', 'Bantuan', HelpCircle]];

export function EmployeeLayout() {
  const isGuide = useMatch('/app/panduan');
  return (
    <div className="min-h-screen bg-wash pb-24">
      <DemoBanner />
      <Header brand={<Brand />} />
      <main className={cx('mx-auto p-4', isGuide ? 'w-full sm:px-6' : 'max-w-xl')}><Outlet /></main>
      <nav aria-label="Navigasi utama" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-chrome">
        <ul className="mx-auto flex max-w-xl">
          {EMP_NAV.map(([to, label, Icon, end]) => (
            <li key={to} className="flex-1">
              <NavLink to={to} end={end} className={({ isActive }) => cx('flex min-h-[60px] flex-col items-center justify-center gap-1 border-t-2 text-xs font-medium transition', isActive ? 'border-white text-white' : 'border-transparent text-white/70 hover:text-white')}>
                <Icon className="h-5 w-5" aria-hidden />{label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ChatWidget lifted />
    </div>
  );
}

/* Menu owner dikelompokkan agar mudah dipindai; item tidak aktif sengaja lebih redup (jangan bersaing memperebutkan perhatian). */
const OWN_GROUPS = [
  ['Harian', [['/owner', 'Ringkasan', LayoutDashboard, true], ['/owner/konfirmasi', 'Konfirmasi', ClipboardCheck], ['/owner/presensi', 'Presensi', CalendarDays]]],
  ['Kelola', [['/owner/karyawan', 'Karyawan & Jadwal', Users], ['/owner/gaji', 'Gaji', Wallet], ['/owner/aturan', 'Pengaturan Aturan', Settings]]],
  ['Lainnya', [['/owner/dasbor', 'Dasbor', ShieldAlert], ['/owner/panduan', 'Panduan', BookOpen]]],
];

function SideContent({ onNavigate }) {
  const { user } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <div className="px-6 py-6"><Brand light /></div>
      <nav aria-label="Menu owner" className="flex-1 overflow-y-auto pb-4">
        {OWN_GROUPS.map(([group, items]) => (
          <div key={group}>
            <p className="px-6 pb-1 pt-4 text-xs font-medium text-white/50">{group}</p>
            <ul>
              {items.map(([to, label, Icon, end]) => (
                <li key={to}>
                  <NavLink to={to} end={end} onClick={onNavigate} className={({ isActive }) => cx('flex min-h-[40px] items-center gap-3 border-l-2 px-6 text-sm transition', isActive ? 'border-white bg-white/10 font-medium text-white' : 'border-transparent text-white/70 hover:bg-white/5 hover:text-white')}>
                    <Icon className="h-[18px] w-[18px]" aria-hidden />{label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/10 px-6 py-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white">{initials(user.name)}</span>
        <div className="min-w-0"><p className="truncate text-sm font-medium text-white">{user.name}</p><p className="text-xs text-white/50">Owner</p></div>
      </div>
    </div>
  );
}

export function OwnerLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const isGuide = useMatch('/owner/panduan');
  return (
    <div className="min-h-screen bg-wash md:flex" key={pathname.startsWith('/owner') ? 'o' : 'x'}>
      <aside className="no-print hidden w-64 shrink-0 bg-chrome md:block">
        <div className="sticky top-0 h-screen"><SideContent /></div>
      </aside>
      {open && (
        <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-72 animate-fade-in bg-chrome">
            <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-white hover:bg-white/10"><X className="h-5 w-5" /></button>
            <SideContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <DemoBanner />
        <Header brand={<span className="font-display text-lg font-medium">Panel Owner</span>} left={<button onClick={() => setOpen(true)} aria-label="Buka menu" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-wash md:hidden"><Menu className="h-5 w-5" /></button>} />
        <main className={cx('p-4 sm:p-6', !isGuide && 'max-w-[88rem]')}><Outlet /></main>
      </div>
      <ChatWidget />
    </div>
  );
}
