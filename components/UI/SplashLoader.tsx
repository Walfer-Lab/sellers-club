import Image from 'next/image'

export default function SplashLoader({ fullScreen = true }: { fullScreen?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`${
        fullScreen ? 'min-h-dvh w-full' : 'min-h-[60dvh] w-full'
      } bg-white flex flex-col items-center justify-center px-6`}
    >
      <Image
        src="/LOGO_MAIN.png"
        alt="MetricMart"
        width={1001}
        height={207}
        priority
        unoptimized
        className="h-10 sm:h-12 w-auto"
      />
      <div className="mt-5 w-32 h-[3px] rounded-full bg-[#E5E5EA] overflow-hidden relative">
        <div className="absolute inset-y-0 left-0 w-12 rounded-full bg-[#0071E3] ui-progress-bar" />
      </div>
    </div>
  )
}
