export default function TaxBillingLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-44 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-64 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="max-w-2xl space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
        ))}
      </div>
    </div>
  );
}
