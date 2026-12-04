const dateOnlyFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const dateShortFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yangon',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const dateTimeShortFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yangon',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

/**
 * Hydration-safe formatter for `@db.Date` calendar dates (stored as UTC midnight).
 * Produces identical output on Vercel UTC servers and Myanmar/international browsers.
 */
export function formatDateOnly(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return dateOnlyFormatter.format(date);
}

/**
 * Hydration-safe short calendar date (e.g. "04 Dec").
 */
export function formatDateShort(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return dateShortFormatter.format(date);
}

/**
 * Hydration-safe timestamp formatter pinned to Myanmar time (Asia/Yangon, UTC+06:30).
 */
export function formatDateTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return dateTimeFormatter.format(date);
}

/**
 * Hydration-safe short timestamp formatter pinned to Myanmar time (e.g. "04 Dec, 11:04 am").
 */
export function formatDateTimeShort(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return dateTimeShortFormatter.format(date);
}
