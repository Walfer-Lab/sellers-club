export default function PayoutsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-28 rounded-md bg-[#F2F2F7]" />
          <div className="h-4 w-72 rounded bg-[#F5F5F7]" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-[#F2F2F7]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="ui-card h-24 p-5" />
        ))}
      </div>
      <div className="ui-card h-44" />
      <div className="ui-card h-56" />
    </div>
  )
}
