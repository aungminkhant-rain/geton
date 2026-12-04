'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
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
  { key: 'guide', href: '/guide', icon: BookOpen },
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
  guide: { en: 'User Guide', mm: 'အသုံးပြုနည်း' },
  ledger: { en: 'Payment Ledger', mm: 'ငွေစာရင်း' },
  expenses: { en: 'Expenses', mm: 'အသုံးစရိတ်' },
  suppliers: { en: 'Suppliers', mm: 'ပေးသွင်းသူများ' },
  closing: { en: 'Closing', mm: 'စာရင်းပိတ်ခြင်း' },
  reports: { en: 'Reports', mm: 'အစီရင်ခံစာများ' },
  logs: { en: 'System Logs', mm: 'စနစ်မှတ်တမ်းများ' },
  settings: { en: 'Settings', mm: 'ဆက်တင်များ' },
};
const shortMobileLabels: Record<string, { en: string; mm: string }> = {
  dashboard: { en: 'Home', mm: 'ပင်မ' },
  pos: { en: 'POS', mm: 'POS' },
  orders: { en: 'Orders', mm: 'အော်ဒါ' },
  stock: { en: 'Stock', mm: 'စတော့' },
  guide: { en: 'Guide', mm: 'လမ်းညွှန်' },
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
        className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-medium leading-relaxed transition ${
          active
            ? 'border border-[#c89b3c]/40 bg-white/10 text-[#f8e7bf] shadow-[0_2px_10px_rgba(0,0,0,0.18)]'
            : 'border border-transparent text-white/75 hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        {active ? (
          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#e0b354]" />
        ) : null}
        <Icon
          size={18}
          strokeWidth={active ? 2.1 : 1.75}
          className={active ? 'text-[#e7c574]' : 'text-white/55'}
        />
        {label(key)}
      </Link>
    );
  };

  const userBlock = (
    <div className="border-t border-white/10 bg-black/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c89b3c]/60 bg-gradient-to-br from-[#1b3364] to-[#0a1530] text-xs font-semibold text-[#f5d07a] shadow-inner">
          {initials || 'U'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">
            {user.fullName}
          </p>
          <p className="truncate text-xs text-[#e7c574]/85">
            {user.role === 'OWNER'
              ? locale === 'en'
                ? 'Owner · Admin'
                : 'ပိုင်ရှင် · Admin'
              : locale === 'en'
                ? 'Staff'
                : 'ဝန်ထမ်း'}
          </p>
        </div>
      </div>
      <form action={logoutAction} className="lg:hidden">
        <input type="hidden" name="locale" value={locale} />
        <button className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-error/40 bg-error/15 px-3 text-sm font-medium text-[#ffb4c4] hover:bg-error/25">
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
    <div className="bg-linen-pattern min-h-[100dvh] lg:flex">
      <aside className="app-chrome hidden w-[256px] shrink-0 border-r border-[#c89b3c]/25 bg-gradient-to-b from-[#081228] via-[#0e1d3f] to-[#09142c] text-white shadow-[4px_0_24px_rgba(10,21,48,0.14)] lg:flex lg:flex-col">
        <div className="border-b border-white/10 px-4 py-5">
          <Link
            href={`/${locale}${user.role === 'OWNER' ? '/owner/dashboard' : '/pos'}`}
            className="flex items-center gap-3"
          >
            <img
              src="/logo.png"
              alt="Get On Fashion"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-full border-2 border-[#d4a446]/80 bg-black object-cover shadow-[0_2px_10px_rgba(212,164,70,0.28)]"
            />
            <div className="min-w-0">
              <p className="font-display truncate text-base font-bold leading-tight text-white">
                Get-on Fashion
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#e7c574]/85">
                <Building2 size={11} />
                {user.branchName}
              </p>
            </div>
          </Link>
        </div>
        <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto p-3">
          {publicNav.map(({ key, href, icon }) => navLink(key, href, icon))}
          {user.role === 'OWNER' ? (
            <>
              <div className="flex items-center gap-2 px-3 pb-1.5 pt-5">
                <span className="h-px flex-1 bg-white/10" />
                <p className="text-[11px] font-semibold uppercase text-[#e7c574]/75">
                  {locale === 'en' ? 'Owner Suite' : 'ပိုင်ရှင်'}
                </p>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              {ownerNav.map(({ key, href, icon }) => navLink(key, href, icon))}
            </>
          ) : null}
        </nav>
        {userBlock}
      </aside>

      <div className="flex min-h-[100dvh] min-w-0 flex-1 flex-col">
        <header className="app-chrome sticky top-0 z-10 flex min-h-14 items-center justify-between border-b border-hairline bg-canvas/90 px-3 pt-[env(safe-area-inset-top)] shadow-[0_1px_8px_rgba(34,24,12,0.05)] backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-charcoal hover:bg-surface-hover lg:hidden"
              aria-label={locale === 'en' ? 'Open menu' : 'မီနူးဖွင့်မည်'}
              aria-expanded={menuOpen}
            >
              <Menu size={20} />
            </button>
            <Link
              href={`/${locale}${user.role === 'OWNER' ? '/owner/dashboard' : '/pos'}`}
              className="flex min-w-0 items-center gap-2 lg:hidden"
            >
              <img
                src="/logo.png"
                alt="Get On Fashion"
                width={34}
                height={34}
                className="h-8 w-8 shrink-0 rounded-full border border-[#d4a446]/80 bg-black object-cover shadow-sm"
              />
              <p className="font-display truncate text-sm font-bold text-primary">
                Get-on Fashion
              </p>
            </Link>
            <div className="hidden items-center gap-2 rounded-full border border-hairline bg-surface-soft/80 px-3 py-1 text-xs text-slate lg:inline-flex">
              <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_6px_rgba(22,156,53,0.6)]" />
              <span className="font-semibold text-primary">{user.branchName}</span>
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href={switchedPath}
              className="inline-flex min-h-10 items-center rounded-lg border border-hairline-strong bg-canvas px-3 text-xs font-semibold text-primary shadow-sm transition hover:border-[#c89b3c] hover:bg-surface-hover"
            >
              {locale === 'en' ? 'မြန်မာ' : 'EN'}
            </Link>
            <span
              className={`hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold sm:inline-flex ${
                user.role === 'OWNER'
                  ? 'border border-[#c89b3c]/50 bg-primary text-[#f5d07a] shadow-sm'
                  : 'border border-hairline bg-surface text-charcoal'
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
                className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border border-hairline-strong bg-canvas px-2.5 text-xs font-medium text-charcoal shadow-sm transition hover:border-error/45 hover:bg-tint-rose hover:text-[#9b1c1c] sm:px-3"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">
                  {locale === 'en' ? 'Log out' : 'ထွက်မည်'}
                </span>
              </button>
            </form>
          </div>
        </header>

        <main className="animate-page-in mx-auto w-full max-w-[1440px] flex-1 px-3.5 py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
          {children}
        </main>

        <nav className="app-chrome fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-hairline bg-canvas/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 shadow-[0_-4px_16px_rgba(34,24,12,0.08)] backdrop-blur-md lg:hidden">
          {mobileTabs.map(({ key, href, icon: Icon }) => {
            const active = pathname === `/${locale}${href}` || pathname.endsWith(href);
            return (
              <Link
                key={key}
                href={`/${locale}${href}`}
                className={`flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-semibold transition ${
                  active ? 'text-primary' : 'text-steel'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active
                      ? 'bg-primary text-[#f5d07a] shadow-sm'
                      : 'text-slate'
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.75} />
                </span>
                <span className="max-w-full truncate">
                  {shortMobileLabels[key]?.[locale] ?? label(key)}
                </span>
              </Link>
            );
          })}
          {user.role === 'OWNER' ? (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className={`flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-semibold transition ${
                menuOpen ? 'text-primary' : 'text-steel'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                  menuOpen ? 'bg-primary text-[#f5d07a]' : 'text-slate'
                }`}
              >
                <Menu size={18} strokeWidth={1.85} />
              </span>
              <span className="max-w-full truncate">
                {locale === 'mm' ? 'အခြား' : 'More'}
              </span>
            </button>
          ) : null}
        </nav>
      </div>

      {menuOpen ? (
        <div className="app-chrome fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 h-full w-full bg-primary/50 backdrop-blur-[2px]"
          />
          <aside className="absolute left-0 top-0 flex h-[100dvh] w-72 max-w-[85vw] flex-col border-r border-[#c89b3c]/30 bg-gradient-to-b from-[#081228] via-[#0e1d3f] to-[#09142c] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Get On Fashion"
                  width={38}
                  height={38}
                  className="h-9 w-9 shrink-0 rounded-full border-2 border-[#d4a446]/80 bg-black object-cover"
                />
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold leading-relaxed text-white">
                    Get-on Fashion
                  </p>
                  <p className="truncate text-xs text-[#e7c574]/85">{user.branchName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={locale === 'en' ? 'Close menu' : 'မီနူးပိတ်မည်'}
                className="min-h-10 min-w-10 rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
              >
                <X size={20} className="mx-auto" />
              </button>
            </div>
            <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto p-3">
              {publicNav.map(({ key, href, icon }) =>
                navLink(key, href, icon, () => setMenuOpen(false)),
              )}
              {user.role === 'OWNER' ? (
                <>
                  <div className="flex items-center gap-2 px-3 pb-1.5 pt-5">
                    <span className="h-px flex-1 bg-white/10" />
                    <p className="text-[11px] font-semibold uppercase text-[#e7c574]/75">
                      {locale === 'en' ? 'Owner Suite' : 'ပိုင်ရှင်'}
                    </p>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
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
