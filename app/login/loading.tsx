export default function LoginLoading() {
  return (
    <main className="min-h-dvh w-full bg-white flex flex-col px-6 py-6 sm:px-10 sm:py-8 animate-pulse">
      <div className="h-6 sm:h-7 w-32 rounded bg-[#ECEEF1]" />

      <div className="flex-1 flex items-center justify-center py-8 pb-16">
        <div className="w-full max-w-[330px] mx-auto space-y-4">
          <div className="space-y-1.5">
            <div className="h-6 w-48 rounded-md bg-[#E5E7EB]" />
            <div className="h-6 w-64 rounded-md bg-[#F0F2F5]" />
          </div>
          <div className="space-y-2.5">
            <div className="h-[38px] w-full rounded-[9px] bg-[#F3F4F6]" />
            <div className="h-[38px] w-full rounded-[9px] bg-[#DBEAFE]" />
          </div>
          <div className="flex items-center gap-3 py-0.5">
            <span className="h-px flex-1 bg-[#ECEEF1]" />
            <span className="h-3 w-4 rounded bg-[#F3F4F6]" />
            <span className="h-px flex-1 bg-[#ECEEF1]" />
          </div>
          <div className="h-[38px] w-full rounded-[9px] border border-[#E5E7EB] bg-white" />
          <div className="h-3 w-52 mx-auto rounded bg-[#F3F4F6]" />
        </div>
      </div>

      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 h-9 w-[92px] rounded-full bg-[#F3F4F6]" />
    </main>
  )
}
