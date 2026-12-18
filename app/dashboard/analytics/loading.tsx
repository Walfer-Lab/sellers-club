export default function AnalyticsLoading() {
  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-28 rounded-lg bg-neutral-200" />
        <div className="h-4 w-64 rounded bg-neutral-100" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] p-4 flex flex-col justify-between"
          >
            <div className="h-3 w-20 rounded bg-neutral-200" />
            <div className="h-7 w-20 rounded bg-neutral-200" />
          </div>
        ))}
      </div>

      <div className="bg-[#FAFAFA] border border-gray-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 bg-neutral-200 rounded" />
          <div className="flex gap-2">
            <div className="h-7 w-14 bg-neutral-200 rounded-full" />
            <div className="h-7 w-14 bg-neutral-200 rounded-full" />
            <div className="h-7 w-14 bg-neutral-200 rounded-full" />
          </div>
        </div>
        <div className="h-64 w-full bg-neutral-200/70 rounded-xl" />
      </div>
    </main>
  )
}
