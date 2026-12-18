export default function EditProductLoading() {
  return (
    <main className="max-w-3xl px-4 sm:px-7 py-6 space-y-6 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-neutral-200" />
        <div className="space-y-1.5">
          <div className="h-6 w-36 rounded-lg bg-neutral-200" />
          <div className="h-3.5 w-60 rounded bg-neutral-100" />
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white p-6 space-y-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-3.5 w-24 rounded bg-neutral-200" />
            <div className="h-10 w-full rounded-xl bg-neutral-100" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white p-6">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-neutral-100" />
          ))}
        </div>
      </div>
    </main>
  )
}
