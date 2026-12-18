export default function ProductsLoading() {
  return (
    <main className="px-4 sm:px-7 py-6 space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-28 rounded-lg bg-neutral-200" />
        <div className="h-10 w-32 rounded-full bg-neutral-900/15" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="h-10 w-full max-w-md rounded-full bg-neutral-100 border border-gray-200" />
        <div className="flex gap-2">
          <div className="h-9 w-36 rounded-full bg-neutral-100 border border-gray-200" />
          <div className="h-9 w-36 rounded-full bg-neutral-100 border border-gray-200" />
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white overflow-hidden">
        <div className="h-11 bg-[#FAFAFA] border-b border-gray-200/80" />
        <div className="divide-y divide-gray-100">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5">
              <div className="w-4 h-4 rounded bg-neutral-200 shrink-0" />
              <div className="w-10 h-10 rounded-xl bg-neutral-100 shrink-0" />
              <div className="flex-1 h-4 max-w-[200px] rounded bg-neutral-200" />
              <div className="h-5 w-16 rounded-full bg-neutral-100" />
              <div className="h-4 w-14 rounded bg-neutral-200" />
              <div className="h-5 w-20 rounded bg-neutral-100 hidden sm:block" />
              <div className="w-8 h-8 rounded-full bg-neutral-100 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
