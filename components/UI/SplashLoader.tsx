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
        src="/LOGO_MAIN_TRIM.png"
        alt="MetricMart"
        width={921}
        height={127}
        priority
        unoptimized
        className="h-7 sm:h-8 w-auto object-contain"
      />
      <div className="mt-4 w-32 h-[3px] rounded-full bg-[#E5E5EA] overflow-hidden relative">
        <div className="absolute inset-y-0 left-0 w-12 rounded-full bg-[#0071E3] ui-progress-bar" />
      </div>
    </div>
  )
}
