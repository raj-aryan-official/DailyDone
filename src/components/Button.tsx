import { LoaderCircle } from 'lucide-react'
import { motion, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'

import { cx } from '../lib/cx'

export type ButtonVariant = 'pill' | 'primary' | 'secondary' | 'ghost' | 'danger' | 'glass'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

const variants: Record<ButtonVariant, string> = {
  pill: 'bg-[#111827] text-white hover:bg-black',
  primary: 'bg-[#111827] text-white hover:bg-black',
  secondary: 'border border-[#e5e7eb] bg-white text-[#111827] hover:bg-[#f7f8fa]',
  ghost: 'text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]',
  danger: 'border border-[#fecaca] bg-white text-[#b91c1c] hover:bg-[#fef2f2]',
  glass: 'bg-white/15 text-white hover:bg-white/25',
}

const sizes: Record<ButtonSize, string> = {
  xs: 'h-7 rounded-md px-2.5 text-[12px]',
  sm: 'h-8 rounded-lg px-3 text-[13px]',
  md: 'h-9 rounded-lg px-3.5 text-[13.5px]',
  lg: 'h-11 rounded-lg px-5 text-[14.5px]',
}

export type ButtonProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Shows a spinner and blocks clicks. */
  loading?: boolean
  children: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, disabled, className, children, ...rest }: ButtonProps) {
  return (
    <motion.button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        !loading && 'disabled:opacity-45',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </motion.button>
  )
}
