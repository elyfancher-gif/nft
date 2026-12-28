export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-3xl bg-card" />
        <div className="space-y-4">
          <div className="h-6 w-24 animate-pulse rounded-full bg-card" />
          <div className="h-10 w-2/3 animate-pulse rounded-lg bg-card" />
          <div className="h-4 w-full animate-pulse rounded bg-card" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-card" />
          <div className="h-28 animate-pulse rounded-2xl bg-card" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-20 animate-pulse rounded-2xl bg-card" />
            <div className="h-20 animate-pulse rounded-2xl bg-card" />
          </div>
        </div>
      </div>
    </div>
  );
}
