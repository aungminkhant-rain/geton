'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Building2,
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

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const navLink = (
    key: string,
    href: string,
    Icon: typeof ShoppingCart,
    onNavigate?: () => void,
  ) => {
    const active = pathname === `/${locale}${href}` || pathname.endsWith(href);
    return (
      <Link
        key={key}
        href={`/${locale}${href}`}
        onClick={onNavigate}
        className={`relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium leading-relaxed transition ${
          active
            ? 'border border-hairline bg-canvas text-primary shadow-[0_1px_2px_rgba(10,21,48,0.05)]'
            : 'text-charcoal hover:bg-surface-hover'
        }`}
      >
        {active ? (
          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" />
        ) : null}
        <Icon
          size={18}
          strokeWidth={active ? 2 : 1.75}
          className={active ? 'text-primary' : 'text-slate'}
        />
        {label(key)}
      </Link>
    );
  };

  const userBlock = (
    <div className="border-t border-hairline bg-surface-soft/70 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
          {initials || 'U'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">
            {user.fullName}
          </p>
          <p className="truncate text-xs text-steel">
            {user.role === 'OWNER'
              ? locale === 'en'
                ? 'Owner'
                : 'ပိုင်ရှင်'
              : locale === 'en'
                ? 'Staff'
                : 'ဝန်ထမ်း'}
          </p>
        </div>
      </div>
      <form action={logoutAction} className="lg:hidden">
        <input type="hidden" name="locale" value={locale} />
        <button className="mt-3 flex min-h-11 w-full items-center gap-2 rounded-md border border-error/25 bg-tint-rose/60 px-3 text-sm font-medium text-[#9b1c1c] hover:bg-tint-rose">
          <LogOut size={16} />
          {locale === 'en' ? 'Log out' : 'ထွက်မည်'}
        </button>
      </form>
    </div>
  );

  const mobileTabs =
    user.role === 'OWNER'
      ? [
          { key: 'dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
          { key: 'pos', href: '/pos', icon: ShoppingCart },
          { key: 'orders', href: '/orders', icon: ClipboardList },
          { key: 'stock', href: '/stock', icon: Boxes },
        ]
      : publicNav;

  return (
    <div className="min-h-screen bg-surface-soft lg:flex">
      <aside className="app-chrome hidden w-sidebar shrink-0 border-r border-hairline bg-surface lg:flex lg:flex-col">
        <div className="border-b border-hairline px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-[#0a1530] to-[#172b58] text-sm font-semibold text-white shadow-sm">
              G
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-snug text-primary">
                Get On Fashion
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-steel">
                <Building2 size={11} />
                {user.branchName}
              </p>
            </div>
          </div>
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
        <header className="app-chrome sticky top-0 z-10 flex h-14 items-center justify-between border-b border-hairline bg-canvas/95 px-4 backdrop-blur-sm sm:px-6">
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
            <div className="flex items-center gap-2 lg:hidden">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-semibold text-white">
                G
              </span>
              <p className="truncate text-sm font-semibold text-primary">
                Get On Fashion
              </p>
            </div>
            <div className="hidden items-center gap-2 rounded-md border border-hairline bg-surface-soft px-2.5 py-1 text-xs text-slate lg:inline-flex">
              <span className="h-2 w-2 rounded-full bg-success" />
              <span className="font-medium text-charcoal">{user.branchName}</span>
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Link
              href={switchedPath}
              className="inline-flex min-h-10 items-center rounded-md border border-hairline-strong bg-canvas px-3 text-xs font-medium text-charcoal transition hover:bg-surface"
            >
              {locale === 'en' ? 'မြန်မာ' : 'EN'}
            </Link>
            <span
              className={`hidden rounded-md px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                user.role === 'OWNER'
                  ? 'bg-primary text-white'
                  : 'border border-hairline bg-tint-gray text-charcoal'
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
                className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-md border border-hairline-strong bg-canvas px-3 text-xs font-medium text-charcoal transition hover:border-error/40 hover:bg-tint-rose/60 hover:text-[#9b1c1c]"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">
                  {locale === 'en' ? 'Log out' : 'ထွက်မည်'}
                </span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          {children}
        </main>

        <nav className="app-chrome fixed inset-x-0 bottom-0 z-10 flex h-bottomnav items-center justify-around border-t border-hairline bg-canvas/95 backdrop-blur-sm lg:hidden">
          {mobileTabs.map(({ key, href, icon: Icon }) => {
            const active = pathname === `/${locale}${href}` || pathname.endsWith(href);
            return (
              <Link
                key={key}
                href={`/${locale}${href}`}
                className={`flex min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? 'text-primary' : 'text-steel'
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.1 : 1.75} />
                {label(key)}
              </Link>
            );
          })}
        </nav>
      </div>

      {menuOpen ? (
        <div className="app-chrome fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 h-full w-full bg-primary/40 backdrop-blur-[1px]"
          />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col border-r border-hairline bg-canvas shadow-xl">
            <div className="flex items-center justify-between border-b border-hairline px-4 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-white">
                  G
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-relaxed text-primary">
                    Get On Fashion Store
                  </p>
                  <p className="truncate text-xs text-steel">{user.branchName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
                className="min-h-10 min-w-10 rounded-md text-steel hover:bg-surface"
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
