export default function DeliveryLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-36 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 flex gap-2">
        <div className="h-11 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 animate-pulse rounded-xl border border-zinc-200 bg-white p-5" />
        ))}
      </div>
    </div>
  );
}
