export default function OrdersLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="h-11 flex-1 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-11 w-40 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 animate-pulse rounded-lg bg-zinc-100" />
                <div className="space-y-2">
                  <div className="h-5 w-24 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-32 animate-pulse rounded bg-zinc-100" />
                </div>
              </div>
              <div className="h-6 w-20 animate-pulse rounded bg-zinc-100" />
            </div>
            <div className="mb-4 h-12 w-full animate-pulse rounded-lg bg-zinc-100" />
            <div className="space-y-2">
              <div className="h-4 w-full animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
