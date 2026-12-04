'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  ClipboardList,
  FileClock,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  WalletCards,
  X,
} from 'lucide-react';
import type { AuthenticatedUser } from '@/lib/auth';

const publicNav = [
  { key: 'pos', href: '/pos', icon: ShoppingCart },
  { key: 'orders', href: '/orders', icon: ClipboardList },
  { key: 'stock', href: '/stock', icon: Boxes },
];
const ownerNav = [
  { key: 'dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
  { key: 'ledger', href: '/owner/ledger', icon: WalletCards },
  { key: 'expenses', href: '/owner/expenses', icon: ReceiptText },
  { key: 'suppliers', href: '/owner/suppliers', icon: Truck },
  { key: 'closing', href: '/owner/closing', icon: LockKeyhole },
  { key: 'reports', href: '/owner/reports', icon: BarChart3 },
  { key: 'logs', href: '/owner/logs', icon: FileClock },
  { key: 'settings', href: '/owner/settings', icon: Settings },
];
const labels: Record<string, { en: string; mm: string }> = {
  dashboard: { en: 'Dashboard', mm: 'ဒက်ရှ်ဘုတ်' },
  pos: { en: 'POS Sales', mm: 'အရောင်း POS' },
  orders: { en: 'Online & COD Orders', mm: 'အွန်လိုင်းနှင့် COD' },
  stock: { en: 'Stock', mm: 'စတော့' },
  ledger: { en: 'Payment Ledger', mm: 'ငွေစာရင်း' },
  expenses: { en: 'Expenses', mm: 'အသုံးစရိတ်' },
  suppliers: { en: 'Suppliers', mm: 'ပေးသွင်းသူများ' },
  closing: { en: 'Closing', mm: 'စာရင်းပိတ်ခြင်း' },
  reports: { en: 'Reports', mm: 'အစီရင်ခံစာများ' },
  logs: { en: 'System Logs', mm: 'စနစ်မှတ်တမ်းများ' },
  settings: { en: 'Settings', mm: 'ဆက်တင်များ' },
};

type Props = {
  user: AuthenticatedUser;
  locale: 'en' | 'mm';
  children: React.ReactNode;
  logoutAction: (formData: FormData) => Promise<void>;
};

export function AppShell({ user, locale, children, logoutAction }: Props) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const label = (key: string) => labels[key][locale];
  const switchLocale = locale === 'en' ? 'mm' : 'en';
  const switchedPath = pathname.replace(/^\/(en|mm)/, `/${switchLocale}`);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [menuOpen]);

  const navLink = (
    key: string,
    href: string,
    Icon: typeof ShoppingCart,
    onNavigate?: () => void,
  ) => {
    const active = pathname.endsWith(href);
    return (
      <Link
        key={key}
        href={`/${locale}${href}`}
        onClick={onNavigate}
        className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium leading-relaxed transition ${
          active
            ? 'border border-hairline bg-canvas text-primary'
            : 'text-charcoal hover:bg-surface-hover'
        }`}
      >
        <Icon size={18} strokeWidth={1.8} />
        {label(key)}
      </Link>
    );
  };

  const userBlock = (
    <div className="border-t border-hairline p-4">
      <p className="truncate text-sm font-medium">{user.fullName}</p>
      <p className="mt-1 text-xs text-steel">
        {user.role === 'OWNER'
          ? locale === 'en'
            ? 'Owner'
            : 'ပိုင်ရှင်'
          : locale === 'en'
            ? 'Staff'
            : 'ဝန်ထမ်း'}
      </p>
      <form action={logoutAction} className="lg:hidden">
        <input type="hidden" name="locale" value={locale} />
        <button className="mt-3 flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm text-steel hover:bg-surface-hover">
          <LogOut size={16} />
          {locale === 'en' ? 'Log out' : 'ထွက်မည်'}
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <aside className="app-chrome hidden w-sidebar shrink-0 border-r border-hairline bg-surface lg:flex lg:flex-col">
        <div className="border-b border-hairline px-5 py-5">
          <p className="text-base font-semibold leading-relaxed text-primary">Get On Fashion Store</p>
          <p className="mt-1 text-xs text-steel">{user.branchName}</p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {publicNav.map(({ key, href, icon }) => navLink(key, href, icon))}
          {user.role === 'OWNER' ? (
            <>
              <p className="px-3 pb-1 pt-5 text-xs font-semibold text-steel">
                {locale === 'en' ? 'Owner' : 'ပိုင်ရှင်'}
              </p>
              {ownerNav.map(({ key, href, icon }) => navLink(key, href, icon))}
            </>
          ) : null}
        </nav>
        {userBlock}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="app-chrome sticky top-0 z-10 flex h-14 items-center justify-between border-b border-hairline bg-canvas px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="min-h-11 min-w-11 rounded-md p-2 text-steel hover:bg-surface lg:hidden"
              aria-label={locale === 'en' ? 'Open menu' : 'မီနူးဖွင့်မည်'}
              aria-expanded={menuOpen}
            >
              <Menu size={20} />
            </button>
            <p className="truncate text-sm font-semibold lg:hidden">Get On Fashion</p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Link
              href={switchedPath}
              className="min-h-11 rounded-md border border-hairline-strong px-3 py-2 text-sm font-medium text-charcoal hover:bg-surface"
            >
              {locale === 'en' ? 'မြန်မာ' : 'EN'}
            </Link>
            <span
              className={`hidden rounded-md px-2 py-1 text-xs font-medium sm:inline ${
                user.role === 'OWNER' ? 'bg-primary text-white' : 'bg-tint-gray text-charcoal'
              }`}
            >
              {user.role === 'OWNER'
                ? locale === 'en'
                  ? 'Owner'
                  : 'ပိုင်ရှင်'
                : locale === 'en'
                  ? 'Staff'
                  : 'ဝန်ထမ်း'}
            </span>
            <form action={logoutAction}>
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                title={locale === 'en' ? 'Log out' : 'ထွက်မည်'}
                aria-label={locale === 'en' ? 'Log out' : 'ထွက်မည်'}
                className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-hairline-strong px-3 text-sm font-medium text-charcoal hover:bg-surface"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">{locale === 'en' ? 'Log out' : 'ထွက်မည်'}</span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          {children}
        </main>

        <nav className="app-chrome fixed inset-x-0 bottom-0 z-10 flex h-bottomnav items-center justify-around border-t border-hairline bg-canvas lg:hidden">
          {(user.role === 'OWNER'
            ? [
                { key: 'dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
                ...publicNav.slice(0, 2),
              ]
            : publicNav
          ).map(({ key, href, icon: Icon }) => (
            <Link
              key={key}
              href={`/${locale}${href}`}
              className={`flex min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 text-[11px] ${
                pathname.endsWith(href) ? 'text-primary' : 'text-steel'
              }`}
            >
              <Icon size={19} />
              {label(key)}
            </Link>
          ))}
        </nav>
      </div>

      {menuOpen ? (
        <div className="app-chrome fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 h-full w-full bg-primary/40"
          />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col border-r border-hairline bg-canvas shadow-lg">
            <div className="flex items-center justify-between border-b border-hairline px-4 py-4">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold leading-relaxed text-primary">
                  Get On Fashion Store
                </p>
                <p className="mt-1 truncate text-xs text-steel">{user.branchName}</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
                className="min-h-11 min-w-11 rounded-md text-steel hover:bg-surface"
              >
                <X size={20} className="mx-auto" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {publicNav.map(({ key, href, icon }) =>
                navLink(key, href, icon, () => setMenuOpen(false)),
              )}
              {user.role === 'OWNER' ? (
                <>
                  <p className="px-3 pb-1 pt-5 text-xs font-semibold text-steel">
                    {locale === 'en' ? 'Owner' : 'ပိုင်ရှင်'}
                  </p>
                  {ownerNav.map(({ key, href, icon }) =>
                    navLink(key, href, icon, () => setMenuOpen(false)),
                  )}
                </>
              ) : null}
            </nav>
            {userBlock}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
