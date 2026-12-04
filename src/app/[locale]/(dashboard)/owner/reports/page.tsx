import { assertOwner, requireOwner } from '@/lib/auth';
import { getStoreTodayUtc } from '@/lib/ledger';
import {
  getReportsData,
  type ReportChannel,
  type ReportMode,
} from '@/lib/reports-data';
import ReportsClient from '@/components/owner/reports-client';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{
  year?: string;
  mode?: string;
  start?: string;
  end?: string;
  category?: string;
  channel?: string;
}>;

const MODES: ReportMode[] = ['year', 'month', 'custom'];
const CHANNELS: ReportChannel[] = ['ALL', 'WALK_IN', 'ONLINE'];

function boundedInteger(
  value: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

function parseMode(value: string | undefined): ReportMode {
  return MODES.includes(value as ReportMode) ? (value as ReportMode) : 'year';
}

function parseChannel(value: string | undefined): ReportChannel {
  return CHANNELS.includes(value as ReportChannel)
    ? (value as ReportChannel)
    : 'ALL';
}

function parseDate(value: string | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return value;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const user = await requireOwner();
  assertOwner(user);

  const { locale } = await params;
  const query = await searchParams;
  const today = getStoreTodayUtc();
  const year = boundedInteger(
    query.year,
    2000,
    2200,
    today.getUTCFullYear(),
  );
  const mode = parseMode(query.mode);

  const data = await getReportsData({
    year,
    mode,
    start: parseDate(query.start),
    end: parseDate(query.end),
    category: query.category?.trim() || 'ALL',
    channel: parseChannel(query.channel),
  });

  return (
    <ReportsClient data={data} locale={locale === 'mm' ? 'mm' : 'en'} />
  );
}
