import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { loginAction } from '@/actions/auth.actions';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { locale } = await params;
  const safeLocale = locale === 'mm' ? 'mm' : 'en';
  const otherLocale = safeLocale === 'mm' ? 'en' : 'mm';
  const query = await searchParams;
  const t = await getTranslations('login');
  const common = await getTranslations('common');

  const errorMessage =
    query.error === 'inactive'
      ? safeLocale === 'mm'
        ? 'သင့်အကောင့်ကို ပိတ်ထားပါသည်။ ပိုင်ရှင်ထံ ဆက်သွယ်ပါ။'
        : 'Your account is inactive. Please contact the store owner.'
      : query.error
        ? t('invalid')
        : null;

  const switchQuery = query.next
    ? `?next=${encodeURIComponent(query.next.replace(/^\/(en|mm)/, `/${otherLocale}`))}`
    : '';

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
      <section className="w-full max-w-[420px] rounded-lg border border-hairline bg-canvas p-6 sm:p-8">
        <div className="mb-8 flex items-start justify-between gap-3">
          <div>
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-md bg-primary text-lg font-semibold text-white">
              G
            </div>
            <h1 className="text-2xl font-semibold leading-relaxed text-primary">
              {t('title')}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-steel">
              {t('subtitle')}
            </p>
          </div>
          <Link
            href={`/${otherLocale}/login${switchQuery}`}
            className="inline-flex min-h-10 items-center rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal hover:bg-surface"
          >
            {safeLocale === 'en' ? 'မြန်မာ' : 'EN'}
          </Link>
        </div>

        {errorMessage ? (
          <p className="mb-4 rounded-md bg-tint-rose px-3 py-2 text-sm text-error">
            {errorMessage}
          </p>
        ) : null}

        <form action={loginAction} className="space-y-4">
          <input type="hidden" name="locale" value={safeLocale} />
          {query.next ? (
            <input type="hidden" name="next" value={query.next} />
          ) : null}
          <label className="block text-sm font-medium leading-relaxed">
            {t('email')}
            <input
              required
              name="email"
              type="email"
              autoComplete="email"
              className="mt-1.5 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </label>
          <label className="block text-sm font-medium leading-relaxed">
            {t('password')}
            <input
              required
              name="password"
              type="password"
              autoComplete="current-password"
              className="mt-1.5 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </label>
          <button
            className="mt-2 min-h-11 w-full rounded-md bg-primary px-4 py-2 text-sm font-medium leading-relaxed text-white hover:bg-primary-hover"
            type="submit"
          >
            {t('submit')}
          </button>
        </form>
        <p className="mt-8 text-center text-xs text-steel">
          {common('appName')}
        </p>
      </section>
    </main>
  );
}
