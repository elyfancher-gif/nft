export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="h-9 w-56 animate-pulse rounded-lg bg-card" />
      <div className="mt-3 h-4 w-80 animate-pulse rounded bg-card" />
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-line bg-card">
            <div className="aspect-square animate-pulse bg-navy" />
            <div className="space-y-2 p-4">
              <div className="h-3 w-1/2 animate-pulse rounded bg-navy" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-navy" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
