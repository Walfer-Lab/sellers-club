export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3 animate-pulse">
        <div className="font-cabinet text-2xl font-bold tracking-tight text-neutral-900">
          metricmart
        </div>
        <div className="w-32 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
          <div className="w-1/2 h-full bg-neutral-900 rounded-full" />
        </div>
      </div>
    </div>
  );
}
