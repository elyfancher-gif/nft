export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="overflow-hidden rounded-3xl border border-line bg-card">
        <div className="h-32 animate-pulse bg-navy" />
        <div className="px-6 pb-6">
          <div className="-mt-10 mb-4 flex items-end gap-4">
            <div className="h-20 w-20 animate-pulse rounded-2xl border-4 border-card bg-navy" />
            <div className="space-y-2 pb-1">
              <div className="h-6 w-40 animate-pulse rounded bg-navy" />
              <div className="h-3 w-24 animate-pulse rounded bg-navy" />
            </div>
          </div>
          <div className="h-3 w-full max-w-xl animate-pulse rounded bg-navy" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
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
