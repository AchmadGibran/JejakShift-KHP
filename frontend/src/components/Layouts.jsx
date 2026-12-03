import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldAlert,
  Users,
  X,
  History,
  HelpCircle,
  Wallet,
} from 'lucide-react';
import { useAuth, useMeta } from '../lib/contexts';
import ChatWidget from './ChatWidget';
import ChangePassword from './Account';
import { Badge, cx } from './ui';

const DemoBanner = () => {
  const { demo } = useMeta();
  return demo ? (
    <div className="no-print bg-ink px-3 py-1.5 text-center text-xs font-semibold text-white">
      Mode demonstrasi — seluruh data adalah DATA CONTOH, bukan data asli kedai.
    </div>
  ) : null;
};

function Header({ title, left }) {
  const { user, logout } = useAuth();
  const [pw, setPw] = useState(false);
  return (
    <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-white px-3 py-2 sm:px-5">
      <div className="flex items-center gap-2">
        {left}
        <span className="text-lg font-extrabold">{title}</span>
      </div>
      <div className="flex items-center gap-1">
        <span className="mr-1 hidden text-sm text-mute sm:inline">{user.name}</span>
        <button
          onClick={() => setPw(true)}
          aria-label="Ganti kata sandi"
          className="grid h-11 w-11 place-items-center rounded-lg hover:bg-wash"
        >
          <KeyRound className="h-5 w-5" />
        </button>
        <button
          onClick={logout}
          aria-label="Keluar"
          className="grid h-11 w-11 place-items-center rounded-lg hover:bg-wash"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
      <ChangePassword open={pw} onClose={() => setPw(false)} />
    </header>
  );
}

const EMP_NAV = [
  ['/app', 'Beranda', Home, true],
  ['/app/riwayat', 'Riwayat', History],
  ['/app/pengajuan', 'Pengajuan', FileText],
  ['/app/slip', 'Slip', Receipt],
  ['/app/panduan', 'Bantuan', HelpCircle],
];

export function EmployeeLayout() {
  return (
    <div className="min-h-screen bg-wash pb-24">
      <DemoBanner />
      <Header title="Kedai Hitam Putih" />
      <main className="mx-auto max-w-xl p-4">
        <Outlet />
      </main>
      <nav
        aria-label="Navigasi utama"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white"
      >
        <ul className="mx-auto flex max-w-xl">
          {EMP_NAV.map(([to, label, Icon, end]) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold',
                    isActive ? 'text-ink' : 'text-mute',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={cx('h-6 w-6', isActive && 'stroke-[2.5]')} aria-hidden />
                    {label}
                    <span
                      className={cx('h-0.5 w-6 rounded', isActive ? 'bg-ink' : 'bg-transparent')}
                    />
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ChatWidget lifted />
    </div>
  );
}

const OWN_NAV = [
  ['/owner', 'Ringkasan', LayoutDashboard, true],
  ['/owner/konfirmasi', 'Konfirmasi', ClipboardCheck],
  ['/owner/karyawan', 'Karyawan & Jadwal', Users],
  ['/owner/presensi', 'Presensi', CalendarDays],
  ['/owner/gaji', 'Gaji', Wallet],
  ['/owner/aturan', 'Pengaturan Aturan', Settings],
  ['/owner/dasbor', 'Dasbor', ShieldAlert],
  ['/owner/panduan', 'Panduan', BookOpen],
];

export function OwnerLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const links = (
    <ul className="space-y-1 p-3">
      {OWN_NAV.map(([to, label, Icon, end]) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cx(
                'flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-semibold',
                isActive ? 'bg-ink text-white' : 'hover:bg-wash',
              )
            }
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="min-h-screen bg-wash md:flex" key={pathname.startsWith('/owner') ? 'o' : 'x'}>
      <aside className="no-print hidden w-60 shrink-0 border-r border-line bg-white md:block">
        <div className="flex items-center gap-2 p-4">
          <span className="text-lg font-extrabold">Hitam Putih</span>
          <Badge tone="dark">Owner</Badge>
        </div>
        {links}
      </aside>
      {open && (
        <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-label="Menu">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-64 bg-white">
            <button
              onClick={() => setOpen(false)}
              aria-label="Tutup menu"
              className="m-2 grid h-11 w-11 place-items-center rounded-lg hover:bg-wash"
            >
              <X className="h-5 w-5" />
            </button>
            {links}
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <DemoBanner />
        <Header
          title="Panel Owner"
          left={
            <button
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
              className="grid h-11 w-11 place-items-center rounded-lg hover:bg-wash md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          }
        />
        <main className="max-w-[88rem] p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
