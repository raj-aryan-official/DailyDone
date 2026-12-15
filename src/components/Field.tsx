import { motion } from 'motion/react'
import { cloneElement, isValidElement, useId, type ComponentPropsWithoutRef, type ReactNode } from 'react'

import { cx } from '../lib/cx'

/** A label above a control. Pass `error` to turn the control red and announce the message. */
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  const errId = useId()
  const control =
    error && isValidElement(children)
      ? cloneElement(children as React.ReactElement<Record<string, unknown>>, { 'aria-invalid': true, 'aria-describedby': errId })
      : children
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-[#6b7280]">
        {label}
        {hint && <span className="font-normal text-[#9ca3af]">{hint}</span>}
      </span>
      {control}
      {error && (
        <motion.span id={errId} role="alert" initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} className="mt-1.5 block text-[13px] text-[#b91c1c]">
          {error}
        </motion.span>
      )}
    </label>
  )
}

/** A field whose control is a group (radios), so it can't sit inside a <label>. */
export function FieldGroup({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-[#6b7280]">
        {label}
        {hint && <span className="font-normal text-[#9ca3af]">{hint}</span>}
      </span>
      {children}
    </div>
  )
}

const control =
  'h-10 w-full rounded-lg border border-[#e5e7eb] bg-white px-3 text-[14px] text-[#111827] outline-none transition-shadow placeholder:text-[#9ca3af] focus:border-[#111827] focus:shadow-[0_0_0_1px_#111827] aria-invalid:border-[#dc2626] disabled:cursor-not-allowed disabled:opacity-55'

export function Input({ className, ...rest }: ComponentPropsWithoutRef<'input'>) {
  return <input className={cx(control, className)} {...rest} />
}

/** A row of options with a sliding highlight. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  format = String,
  name,
  size = 'md',
  className,
}: {
  value: T
  options: readonly T[]
  onChange: (v: T) => void
  format?: (v: T) => ReactNode
  /** Accessible name; also keys the sliding highlight, so keep it unique per screen. */
  name: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      className={cx('flex flex-wrap gap-1 rounded-lg bg-[#f7f8fa] p-1', className)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
        e.preventDefault()
        const i = options.indexOf(value)
        const next = options[(i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length]!
        onChange(next)
        requestAnimationFrame(() => e.currentTarget.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
      }}
    >
      {options.map((o) => {
        const on = o === value
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o)}
            className={cx(
              'relative min-w-12 flex-1 rounded-md px-2.5 font-medium transition-colors',
              size === 'sm' ? 'h-7 text-[12.5px]' : 'h-8 text-[13px]',
              on ? 'text-[#111827]' : 'text-[#6b7280] hover:text-[#111827]',
            )}
          >
            {on && (
              <motion.span
                layoutId={`seg-${name}`}
                className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)]"
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5 [&_svg]:size-[14px]">{format(o)}</span>
          </button>
        )
      })}
    </div>
  )
}
