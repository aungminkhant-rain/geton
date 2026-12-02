'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-lg border border-hairline bg-canvas p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-tint-peach text-[#793400]">
          <AlertTriangle size={22} />
        </span>
        <h1 className="mt-4 text-lg font-semibold text-primary">Something went wrong</h1>
        <p className="mm mt-1 text-lg text-primary">တစ်ခုခု မှားယွင်းသွားပါသည်</p>
        <p className="mt-3 text-sm text-steel">
          The page could not load. Your data is safe — please try again.
        </p>
        <p className="mm mt-1 text-sm text-steel">
          စာမျက်နှာ ဖွင့်၍မရပါ။ သင့်ဒေတာ လုံခြုံပါသည် — ထပ်မံကြိုးစားပါ။
        </p>
        {error.digest ? (
          <p className="mt-3 break-all font-mono text-xs text-steel">Ref: {error.digest}</p>
        ) : null}
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <RotateCcw size={16} />
          Try again · ထပ်ကြိုးစားမည်
        </button>
      </div>
    </div>
  );
}
