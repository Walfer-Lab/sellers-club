export default function LegacyPaymentsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-7 w-28 rounded-md bg-[#F2F2F7]" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="ui-card h-24 p-5" />
        ))}
      </div>
      <div className="ui-card h-56" />
    </div>
  )
}
