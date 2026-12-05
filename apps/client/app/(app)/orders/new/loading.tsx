export default function NewOrderLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-40 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-48 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-zinc-200 bg-white p-4" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white p-4 lg:col-span-4" />
      </div>
    </div>
  );
}
