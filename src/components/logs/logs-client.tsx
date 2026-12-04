'use client';

import { useEffect, useMemo, useState } from 'react';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { AuditRow } from '@/lib/audit-data';
import { formatDateTime } from '@/lib/format';

type Props = { rows: AuditRow[]; locale: 'en' | 'mm' };

const copy = {
  en: {
    eyebrow: 'Owner workspace',
    title: 'System Logs',
    search: 'Search summary or entity ID',
    all: 'All',
    action: 'Action',
    entity: 'Entity',
    timestamp: 'Timestamp',
    user: 'User',
    summary: 'Summary',
    details: 'Details',
    noRows: 'No audit events found.',
  },
  mm: {
    eyebrow: 'ပိုင်ရှင်လုပ်ငန်းခွင်',
    title: 'စနစ်မှတ်တမ်းများ',
    search: 'အကျဉ်းချုပ် သို့မဟုတ် Entity ID ရှာရန်',
    all: 'အားလုံး',
    action: 'လုပ်ဆောင်ချက်',
    entity: 'အမျိုးအစား',
    timestamp: 'အချိန်',
    user: 'အသုံးပြုသူ',
    summary: 'အကျဉ်းချုပ်',
    details: 'အသေးစိတ်',
    noRows: 'စနစ်မှတ်တမ်းမတွေ့ပါ။',
  },
} as const;

export function LogsClient({ rows, locale }: Props) {
  const t = copy[locale];
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [selected, setSelected] = useState<AuditRow | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          (!query ||
            `${row.summary} ${row.entityId ?? ''} ${row.actorName}`
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (!action || row.action === action) &&
          (!entity || row.entityType === entity),
      ),
    [rows, query, action, entity],
  );

  const actions = Array.from(new Set(rows.map((row) => row.action)));
  const entities = Array.from(new Set(rows.map((row) => row.entityType)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">{t.eyebrow}</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-primary sm:text-3xl">{t.title}</h1>
        </div>
        <RefreshButton locale={locale} />
      </div>

      <div className="grid gap-2 rounded-lg border border-hairline bg-canvas p-3 md:grid-cols-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          className="h-11 rounded-md border border-hairline-strong px-3 text-sm outline-none focus:border-accent"
        />
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong px-3 text-sm"
        >
          <option value="">
            {t.action}: {t.all}
          </option>
          {actions.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong px-3 text-sm"
        >
          <option value="">
            {t.entity}: {t.all}
          </option>
          {entities.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline bg-canvas">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-semibold text-slate">
              <tr>
                {[t.timestamp, t.user, t.action, t.entity, t.summary, ''].map(
                  (label) => (
                    <th key={label} className="border-b border-hairline px-4 py-3">
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-surface-soft">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-steel">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    {row.actorName}
                    <span className="ml-2 rounded-md bg-tint-gray px-2 py-1 text-xs">
                      {row.actorRole}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-tint-sky px-2 py-1 text-xs">
                      {row.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {row.entityType}
                    {row.entityId ? ` · ${row.entityId.slice(0, 8)}` : ''}
                  </td>
                  <td className="max-w-md px-4 py-3">{row.summary}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelected(row)}
                      className="text-sm text-link-blue hover:underline"
                    >
                      {t.details}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-hairline md:hidden">
          {filtered.map((row) => (
            <button
              type="button"
              key={row.id}
              onClick={() => setSelected(row)}
              className="block w-full p-4 text-left"
            >
              <div className="flex justify-between gap-3">
                <span className="rounded-md bg-tint-sky px-2 py-1 text-xs">
                  {row.action}
                </span>
                <span className="text-xs text-steel">
                  {formatDateTime(row.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">{row.summary}</p>
              <p className="mt-1 text-xs text-steel">
                {row.actorName} · {row.entityType}
              </p>
            </button>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-steel">{t.noRows}</p>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5">
            <div className="flex justify-between">
              <h2 className="font-semibold text-primary">{t.details}</h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-h-11 px-3 text-steel hover:bg-surface"
              >
                ×
              </button>
            </div>
            <pre className="mt-4 max-h-96 overflow-auto rounded-md bg-surface p-4 text-xs">
              {JSON.stringify(selected.metadata ?? {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
