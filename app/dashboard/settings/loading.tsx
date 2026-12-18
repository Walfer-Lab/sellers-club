export default function SettingsLoading() {
  return (
    <main className="max-w-3xl px-4 sm:px-7 py-6 space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-28 rounded-lg bg-neutral-200" />
        <div className="h-4 w-64 rounded bg-neutral-100" />
      </div>

      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-gray-200/80 bg-white p-6 space-y-4"
        >
          <div className="h-5 w-36 rounded bg-neutral-200" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-10 rounded-lg bg-neutral-100" />
            <div className="h-10 rounded-lg bg-neutral-100" />
          </div>
        </div>
      ))}
    </main>
  )
}
