import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';
import en from '../../messages/en.json';
import mm from '../../messages/mm.json';

const messages = { en, mm } as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = await requestLocale;
  if (locale !== 'en' && locale !== 'mm') notFound();
  return { locale, messages: messages[locale] };
});
