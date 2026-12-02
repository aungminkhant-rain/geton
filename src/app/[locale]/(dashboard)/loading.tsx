export default function DashboardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="h-3 w-28 animate-pulse rounded-sm bg-surface" />
          <div className="h-7 w-48 animate-pulse rounded-md bg-surface" />
        </div>
        <div className="h-10 w-32 animate-pulse rounded-md bg-surface" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-lg border border-hairline bg-canvas p-4">
            <div className="h-3 w-20 animate-pulse rounded-sm bg-surface" />
            <div className="mt-3 h-6 w-24 animate-pulse rounded-sm bg-surface" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline bg-canvas">
        <div className="flex items-center gap-3 border-b border-hairline bg-surface-soft px-4 py-3">
          <div className="h-3 w-24 animate-pulse rounded-sm bg-surface" />
          <div className="h-3 w-32 animate-pulse rounded-sm bg-surface" />
          <div className="ml-auto h-3 w-20 animate-pulse rounded-sm bg-surface" />
        </div>
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border-b border-hairline-soft px-4 py-4 last:border-b-0"
          >
            <div className="h-3 w-28 animate-pulse rounded-sm bg-surface" />
            <div className="h-3 flex-1 animate-pulse rounded-sm bg-surface" />
            <div className="h-3 w-16 animate-pulse rounded-sm bg-surface" />
            <div className="h-3 w-20 animate-pulse rounded-sm bg-surface" />
          </div>
        ))}
      </div>

      <p className="text-center text-xs text-steel">
        <span className="mm">ဖွင့်နေသည်…</span>
        <span className="mx-2 text-hairline-strong">·</span>
        Loading…
      </p>
    </div>
  );
}
