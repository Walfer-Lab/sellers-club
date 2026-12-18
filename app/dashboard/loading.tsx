export default function DashboardHomeLoading() {
  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-lg bg-neutral-200" />
          <div className="h-4 w-64 rounded bg-neutral-100" />
        </div>
        <div className="h-10 w-32 rounded-full bg-neutral-200" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] p-5 flex flex-col justify-between"
          >
            <div className="h-3 w-20 rounded bg-neutral-200" />
            <div className="h-7 w-24 rounded bg-neutral-200" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
          <div className="h-5 w-36 rounded bg-neutral-200" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <div className="w-10 h-10 rounded-xl bg-neutral-100 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-44 rounded bg-neutral-200" />
                <div className="h-3 w-16 rounded-full bg-neutral-100" />
              </div>
              <div className="h-4 w-14 rounded bg-neutral-200" />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <div className="h-52 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] p-5" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 rounded-2xl border border-gray-200/80 bg-[#FAFAFA]"
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
