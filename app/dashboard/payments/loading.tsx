export default function PaymentsLoading() {
  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-28 rounded-lg bg-neutral-200" />
        <div className="h-4 w-72 rounded bg-neutral-100" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={`h-24 rounded-2xl border p-4 flex flex-col justify-between ${
              i === 0
                ? 'bg-neutral-900 border-neutral-900'
                : 'bg-[#FAFAFA] border-gray-200/80'
            }`}
          >
            <div className="h-3 w-20 rounded bg-neutral-300/60" />
            <div className="h-7 w-24 rounded bg-neutral-300/70" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-44 rounded-2xl border border-gray-200/80 bg-white" />
        <div className="h-44 rounded-2xl border border-gray-200/80 bg-[#FAFAFA]" />
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white h-56" />
    </main>
  )
}
