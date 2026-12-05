export default function TablesLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-44 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-28 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="mb-2 h-4 w-20 animate-pulse rounded bg-zinc-100" />
            <div className="h-7 w-12 animate-pulse rounded bg-zinc-100" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="h-6 w-16 animate-pulse rounded bg-zinc-100" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-zinc-100" />
            </div>
            <div className="mb-4 h-4 w-24 animate-pulse rounded bg-zinc-100" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
