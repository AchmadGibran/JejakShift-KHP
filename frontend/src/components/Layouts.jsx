import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { Menu as HMenu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  HelpCircle,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Receipt,
  Settings,
  ChartColumn,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth, useMeta } from '../lib/contexts';
import { get } from '../lib/api';
import { initials } from '../lib/format';
import ChatWidget from './ChatWidget';
import ChangePassword from './Account';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { cx, useConfirm } from './ui';

const DemoBanner = () => {
  const { demo } = useMeta();
  if (!demo) return null;
  return (
    <div className="no-print bg-brand px-3 py-1.5 text-center text-xs font-medium text-white">
      Mode demo: semua nama dan angka adalah data contoh.
    </div>
  );
};

/** Menu akun (avatar): ganti kata sandi dan keluar. */
function AccountMenu() {
  const { user, logout } = useAuth();
  const confirm = useConfirm();
  const [changing, setChanging] = useState(false);
  const signOut = async () => {
    const ok = await confirm({
      title: 'Keluar dari akun?',
      message: 'Kamu perlu masuk lagi untuk membuka aplikasi.',
      tone: 'warn',
      confirmLabel: 'Keluar',
      icon: LogOut,
    });
    if (ok) logout();
  };
  const item =
    'flex w-full min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium data-[focus]:bg-wash';
  return (
    <>
      <HMenu as="div" className="relative">
        <MenuButton
          className="flex min-h-[44px] items-center gap-2 rounded-xl px-1.5 transition hover:bg-wash sm:pr-3"
          aria-label="Menu akun"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">
            {initials(user.name)}
          </span>
          <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">
            {user.name}
          </span>
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          className="z-50 mt-1 w-56 rounded-2xl border border-line bg-paper p-1.5 shadow-pop focus:outline-none"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-mute">
              {user.role === 'owner' ? 'Owner' : `@${user.username}`}
            </p>
          </div>
          <MenuItem>
            <button className={item} onClick={() => setChanging(true)}>
              <KeyRound className="h-4 w-4 text-mute" aria-hidden />
              Ganti kata sandi
            </button>
          </MenuItem>
          <MenuItem>
            <button className={cx(item, 'text-danger')} onClick={signOut}>
              <LogOut className="h-4 w-4" aria-hidden />
              Keluar
            </button>
          </MenuItem>
        </MenuItems>
      </HMenu>
      <ChangePassword open={changing} onClose={() => setChanging(false)} />
    </>
  );
}

function Header({ left, brand }) {
  return (
    <header className="no-print sticky top-0 z-30 flex min-h-[60px] items-center justify-between gap-2 border-b border-line bg-paper/95 px-3 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        {left}
        {brand}
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <AccountMenu />
      </div>
    </header>
  );
}

/* ---------------- Karyawan ---------------- */
const EMPLOYEE_NAV = [
  ['/app', 'Beranda', Home, true],
  ['/app/riwayat', 'Riwayat', History],
  ['/app/pengajuan', 'Pengajuan', FileText],
  ['/app/slip', 'Slip', Receipt],
  ['/app/panduan', 'Bantuan', HelpCircle],
];

function BottomNav({ items, label }) {
  return (
    <nav
      aria-label={label}
      className="no-print fixed inset-x-0 bottom-0 z-30 bg-chrome pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-xl px-1">
        {items.map(({ to, label: text, icon: Icon, end, badge, onClick }) => (
          <li key={text} className="flex-1">
            {onClick ? (
              <button
                onClick={onClick}
                className="group flex min-h-[64px] w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-white/70"
              >
                <span className="grid h-8 w-12 place-items-center rounded-full transition group-hover:bg-white/10">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {text}
              </button>
            ) : (
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'group flex min-h-[64px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition',
                    isActive ? 'text-white' : 'text-white/70 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cx(
                        'relative grid h-8 w-12 place-items-center rounded-full transition',
                        isActive ? 'bg-white text-black' : 'group-hover:bg-white/10',
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                      {badge > 0 && (
                        <span className="absolute -right-0.5 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-on-danger">
                          {badge}
                        </span>
                      )}
                    </span>
                    {text}
                  </>
                )}
              </NavLink>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function EmployeeLayout() {
  const isGuide = useMatch('/app/panduan');
  return (
    <div className="min-h-screen bg-wash pb-40">
      <DemoBanner />
      <Header brand={<Logo size="sm" />} />
      <main className={cx('mx-auto p-4', isGuide ? 'w-full max-w-5xl sm:px-6' : 'max-w-xl')}>
        <Outlet />
      </main>
      <BottomNav
        label="Navigasi utama"
        items={EMPLOYEE_NAV.map(([to, label, icon, end]) => ({ to, label, icon, end }))}
      />
      <ChatWidget className="bottom-[88px]" />
    </div>
  );
}

/* ---------------- Owner ---------------- */
// Menu dikelompokkan agar mudah dipindai; item tidak aktif sengaja lebih redup.
const OWNER_GROUPS = [
  [
    'Harian',
    [
      ['/owner', 'Ringkasan', LayoutDashboard, true],
      ['/owner/konfirmasi', 'Konfirmasi', ClipboardCheck],
      ['/owner/presensi', 'Presensi', CalendarDays],
    ],
  ],
  [
    'Kelola',
    [
      ['/owner/karyawan', 'Karyawan & Jadwal', Users],
      ['/owner/gaji', 'Gaji', Wallet],
      ['/owner/aturan', 'Pengaturan Aturan', Settings],
    ],
  ],
  [
    'Lainnya',
    [
      ['/owner/dasbor', 'Dasbor & Ekspor', ChartColumn],
      ['/owner/panduan', 'Panduan', BookOpen],
    ],
  ],
];

function SideContent({ onNavigate, pending }) {
  return (
    <div className="flex h-full flex-col">
      <div className="tiles h-2.5 w-full" aria-hidden />
      <div className="px-6 pb-2 pt-7">
        <Logo size="sm" light />
      </div>
      <nav aria-label="Menu owner" className="flex-1 overflow-y-auto pb-4">
        {OWNER_GROUPS.map(([group, items]) => (
          <div key={group}>
            <p className="px-6 pb-1 pt-5 text-xs font-medium text-white/45">{group}</p>
            <ul>
              {items.map(([to, label, Icon, end]) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cx(
                        'mx-3 flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm transition',
                        isActive
                          ? 'bg-white font-semibold text-black'
                          : 'text-white/70 hover:bg-white/10 hover:text-white',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                    <span className="flex-1">{label}</span>
                    {to === '/owner/konfirmasi' && pending > 0 && (
                      <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-on-danger">
                        {pending}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

/** Jumlah pengajuan menunggu, diperbarui setiap pindah halaman (untuk lencana menu). */
function usePendingCount(pathname) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    get('/requests', { status: 'pending' })
      .then((r) => setCount(r.data.length))
      .catch(() => {});
  }, [pathname]);
  return count;
}

export function OwnerLayout() {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  const isGuide = useMatch('/owner/panduan');
  const pending = usePendingCount(pathname);
  useEffect(() => setDrawer(false), [pathname]);

  const mobileNav = [
    { to: '/owner', label: 'Ringkasan', icon: LayoutDashboard, end: true },
    { to: '/owner/konfirmasi', label: 'Konfirmasi', icon: ClipboardCheck, badge: pending },
    { to: '/owner/presensi', label: 'Presensi', icon: CalendarDays },
    { to: '/owner/gaji', label: 'Gaji', icon: Wallet },
    { label: 'Lainnya', icon: MoreHorizontal, onClick: () => setDrawer(true) },
  ];

  return (
    <div className="min-h-screen bg-wash md:flex">
      <aside className="no-print hidden w-64 shrink-0 bg-chrome md:block dark:border-r dark:border-line">
        <div className="sticky top-0 h-screen">
          <SideContent pending={pending} />
        </div>
      </aside>
      {drawer && (
        <div
          className="no-print fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div
            className="absolute inset-0 animate-fade-in bg-black/60"
            onClick={() => setDrawer(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-in bg-chrome">
            <button
              onClick={() => setDrawer(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-5 grid h-10 w-10 place-items-center rounded-xl text-white hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
            <SideContent pending={pending} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1 pb-40 md:pb-24">
        <DemoBanner />
        <Header
          left={
            <button
              onClick={() => setDrawer(true)}
              aria-label="Buka menu"
              className="grid h-10 w-10 place-items-center rounded-xl hover:bg-wash md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          }
          brand={<span className="truncate font-display text-lg">Panel Owner</span>}
        />
        <main className={cx('mx-auto p-4 sm:p-6', !isGuide && 'max-w-[88rem]')}>
          <Outlet />
        </main>
      </div>
      <div className="md:hidden">
        <BottomNav label="Navigasi owner" items={mobileNav} />
      </div>
      <ChatWidget className="bottom-[88px] md:bottom-5" />
    </div>
  );
}
