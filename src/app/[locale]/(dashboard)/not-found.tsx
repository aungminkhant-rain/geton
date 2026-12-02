'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Compass } from 'lucide-react';

export default function DashboardNotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = params?.locale === 'mm' ? 'mm' : 'en';

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-lg border border-hairline bg-canvas p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-tint-gray text-primary">
          <Compass size={22} />
        </span>
        <p className="mt-4 text-sm font-semibold tabular-nums text-steel">404</p>
        <h1 className="mt-1 text-lg font-semibold text-primary">
          {locale === 'mm' ? 'စာမျက်နှာ မတွေ့ပါ' : 'Page not found'}
        </h1>
        <p className="mm mt-1 text-sm text-steel">
          {locale === 'mm'
            ? 'သင်ရှာနေသော စာမျက်နှာ မရှိပါ သို့မဟုတ် ရွှေ့ပြောင်းသွားပါပြီ။'
            : 'The page you are looking for does not exist or has moved.'}
        </p>
        <Link
          href={`/${locale}/pos`}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
        >
          {locale === 'mm' ? 'POS သို့ ပြန်သွားမည်' : 'Back to POS'}
        </Link>
      </div>
    </div>
  );
}
