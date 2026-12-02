import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = await requestLocale;
  if (locale !== 'en' && locale !== 'mm') notFound();
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
