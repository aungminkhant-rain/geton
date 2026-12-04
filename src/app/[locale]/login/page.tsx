import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { LoginForm } from '@/components/auth/login-form';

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
    <main className="flex min-h-[100dvh] items-center justify-center bg-surface px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <section className="w-full max-w-[430px] overflow-hidden rounded-xl border border-hairline bg-canvas shadow-[0_12px_32px_rgba(10,21,48,0.06)]">
        <div className="bg-gradient-to-br from-[#0a1530] to-[#162852] px-6 py-6 text-white sm:px-8">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.png"
                alt="Get On Fashion"
                width={56}
                height={56}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-[#d4a446]/80 bg-black object-cover shadow-md"
              />
              <div>
                <p className="text-xs text-[#f5d07a]">{common('appName')}</p>
                <h1 className="text-xl font-semibold leading-relaxed text-white">
                  {t('title')}
                </h1>
              </div>
            </div>
            <Link
              href={`/${otherLocale}/login${switchQuery}`}
              className="inline-flex min-h-9 items-center rounded-md border border-white/25 bg-white/10 px-3 text-xs font-medium text-white transition hover:bg-white/20"
            >
              {safeLocale === 'en' ? 'မြန်မာ' : 'EN'}
            </Link>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-white/75">
            {t('subtitle')}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {errorMessage ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-md border border-error/25 bg-tint-rose px-3.5 py-2.5 text-sm text-[#9b1c1c]"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-error" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <LoginForm
            locale={safeLocale}
            nextPath={query.next}
            labels={{
              email: t('email'),
              password: t('password'),
              submit: t('submit'),
              signingIn:
                safeLocale === 'mm' ? 'ဝင်ရောက်နေသည်…' : 'Signing in…',
              showPassword:
                safeLocale === 'mm' ? 'စကားဝှက်ပြမည်' : 'Show password',
              hidePassword:
                safeLocale === 'mm' ? 'စကားဝှက်ဖွက်မည်' : 'Hide password',
            }}
          />

          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-hairline-soft pt-5 text-xs text-steel">
            <ShieldCheck size={14} className="text-[#0e6b22]" />
            <span>
              {safeLocale === 'mm'
                ? 'လုံခြုံသော ဝန်ထမ်းနှင့် ပိုင်ရှင် ဝင်ရောက်မှု'
                : 'Secure role-based workspace access'}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
