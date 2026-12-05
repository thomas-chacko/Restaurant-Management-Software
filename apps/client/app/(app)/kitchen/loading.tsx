export default function KitchenLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-36 animate-pulse rounded-lg bg-zinc-100" />
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 w-24 animate-pulse rounded-full bg-zinc-100" />
            ))}
          </div>
        </div>
        <div className="h-11 w-28 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[1, 2, 3].map((col) => (
          <div key={col} className="space-y-4">
            <div className="h-6 w-36 animate-pulse rounded bg-zinc-100" />
            {[1, 2].map((card) => (
              <div key={card} className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="mb-3 flex justify-between">
                  <div className="h-5 w-24 animate-pulse rounded bg-zinc-100" />
                  <div className="h-4 w-16 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="mb-3 space-y-2">
                  <div className="h-4 w-full animate-pulse rounded bg-zinc-100" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
