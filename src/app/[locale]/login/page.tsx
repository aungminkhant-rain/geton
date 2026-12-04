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
    <main className="bg-linen-pattern flex min-h-[100dvh] items-center justify-center px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <section className="animate-page-in w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#c89b3c]/35 bg-canvas shadow-[0_20px_50px_rgba(10,21,48,0.14)]">
        <div className="relative bg-gradient-to-br from-[#081228] via-[#102145] to-[#1a3160] px-6 py-7 text-white sm:px-8">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-4">
              <img
                src="/logo.png"
                alt="Get On Fashion"
                width={64}
                height={64}
                className="h-16 w-16 shrink-0 rounded-full border-2 border-[#d4a446] bg-black object-cover shadow-[0_4px_16px_rgba(212,164,70,0.35)]"
              />
              <div>
                <p className="text-[11px] font-semibold uppercase text-[#e7c574]">
                  {common('appName')}
                </p>
                <h1 className="font-display mt-0.5 text-2xl font-bold leading-snug text-white">
                  {t('title')}
                </h1>
              </div>
            </div>
            <Link
              href={`/${otherLocale}/login${switchQuery}`}
              className="inline-flex min-h-9 items-center rounded-lg border border-[#e7c574]/35 bg-white/10 px-3 text-xs font-semibold text-[#f7e7bf] transition hover:bg-white/20"
            >
              {safeLocale === 'en' ? 'မြန်မာ' : 'EN'}
            </Link>
          </div>
          <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-relaxed text-white/75">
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
