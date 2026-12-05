export default function BillingLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white p-4" />
        ))}
      </div>
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl border border-zinc-200 bg-white p-5" />
        ))}
      </div>
    </div>
  );
}
