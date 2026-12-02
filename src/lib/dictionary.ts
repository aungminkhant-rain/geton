import en from '../../messages/en.json';
import mm from '../../messages/mm.json';

export type Locale = 'en' | 'mm';
type Section = Record<string, string>;

const dictionaries: Record<Locale, Record<string, Section>> = {
  en: en as unknown as Record<string, Section>,
  mm: mm as unknown as Record<string, Section>,
};

/**
 * Client-safe dictionary lookup. The messages files remain the single source
 * of truth for bilingual copy.
 */
export function t(locale: Locale, section: string, key: string): string {
  return (
    dictionaries[locale][section]?.[key] ??
    dictionaries.en[section]?.[key] ??
    key
  );
}

export function isLocale(value: string): value is Locale {
  return value === 'en' || value === 'mm';
}
