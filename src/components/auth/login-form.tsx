'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { loginAction } from '@/actions/auth.actions';

type Props = {
  locale: 'en' | 'mm';
  nextPath?: string;
  labels: {
    email: string;
    password: string;
    submit: string;
    signingIn: string;
    showPassword: string;
    hidePassword: string;
  };
};

function SubmitButton({
  label,
  busyLabel,
}: {
  label: string;
  busyLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#c89b3c]/45 bg-gradient-to-r from-[#09142c] via-[#11244d] to-[#1a3366] px-4 py-2.5 text-sm font-semibold leading-relaxed text-white shadow-[0_6px_18px_rgba(10,21,48,0.22)] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#c89b3c] focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <>
          <Loader2 size={16} className="animate-spin" />
          {busyLabel}
        </>
      ) : (
        label
      )}
    </button>
  );
}

export function LoginForm({ locale, nextPath, labels }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={loginAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      <label className="block text-sm font-medium leading-relaxed text-charcoal">
        {labels.email}
        <div className="relative mt-1.5">
          <Mail
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-steel"
          />
          <input
            required
            name="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="name@getonfashion.com"
            className="h-11 w-full rounded-md border border-hairline-strong bg-canvas pl-10 pr-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>
      </label>

      <label className="block text-sm font-medium leading-relaxed text-charcoal">
        {labels.password}
        <div className="relative mt-1.5">
          <Lock
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-steel"
          />
          <input
            required
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            className="h-11 w-full rounded-md border border-hairline-strong bg-canvas pl-10 pr-11 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? labels.hidePassword : labels.showPassword}
            title={showPassword ? labels.hidePassword : labels.showPassword}
            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-steel transition hover:bg-surface hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/30"
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </label>

      <SubmitButton label={labels.submit} busyLabel={labels.signingIn} />
    </form>
  );
}
