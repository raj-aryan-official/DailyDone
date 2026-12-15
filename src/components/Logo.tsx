import { cx } from '../lib/cx'

/** The DailyDone mark: a white check on a black rounded square. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={cx('shrink-0', className)}>
      <rect width="32" height="32" rx="8" fill="#111827" />
      <path d="M9 16.4l4.7 4.7L23.2 11.6" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Mark plus wordmark. Pass `compact` to show only the mark. */
export function Logo({ compact = false, size = 28, className }: { compact?: boolean; size?: number; className?: string }) {
  return (
    <span className={cx('flex min-w-0 items-center gap-2 text-[#111827]', compact && 'justify-center', className)}>
      <LogoMark size={size} />
      {!compact && <span className="truncate text-[14.5px] font-semibold tracking-tight">DailyDone</span>}
    </span>
  )
}
