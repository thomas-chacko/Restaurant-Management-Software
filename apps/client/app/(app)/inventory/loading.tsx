export default function InventoryLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl border border-zinc-200 bg-white" />
        ))}
      </div>
    </div>
  );
}
