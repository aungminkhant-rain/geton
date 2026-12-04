'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

type Props = {
  locale: 'en' | 'mm';
  compact?: boolean;
};

export function RefreshButton({ locale, compact = false }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const label = pending
    ? locale === 'mm'
      ? 'ပြန်စစ်နေသည်…'
      : 'Refreshing…'
    : locale === 'mm'
      ? 'ပြန်စစ်မည်'
      : 'Refresh';

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
      title={label}
      aria-label={label}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-hairline-strong bg-canvas px-3 text-sm font-medium text-charcoal transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
    >
      <RefreshCw size={15} className={pending ? 'animate-spin' : ''} />
      {compact ? <span className="hidden sm:inline">{label}</span> : label}
    </button>
  );
}
