import { ArrowLeftToLine, ArrowRightToLine, CalendarDays, Code2, FolderKanban, Library, ListTodo, Menu as MenuIcon, Settings, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Logo } from '../components/Logo'
import type { Prefs } from '../data'
import { cx } from '../lib/cx'
import { Link } from '../lib/router'

const navItems = [
  { href: '/today', label: 'Today', icon: <ListTodo /> },
  { href: '/calendar', label: 'Calendar', icon: <CalendarDays /> },
  { href: '/dsa', label: 'DSA Tracker', icon: <Code2 /> },
  { href: '/resources', label: 'Resources', icon: <Library /> },
  { href: '/projects', label: 'Projects', icon: <FolderKanban /> },
]

export function Shell({
  path,
  prefs,
  children,
}: {
  path: string
  prefs: Prefs
  children: ReactNode
}) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('student-os:sidebar') === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem('student-os:sidebar', collapsed ? 'collapsed' : 'open')
  }, [collapsed])
  useEffect(() => setMobileOpen(false), [path])

  const isActive = (href: string) => (href === '/today' ? path === '/' || path === '/today' : path === href || path.startsWith(href + '/'))

  const link = (href: string, label: string, icon: ReactNode, compact: boolean) => (
    <Link
      key={href}
      href={href}
      title={compact ? label : undefined}
      aria-current={isActive(href) ? 'page' : undefined}
      className={cx(
        'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
        compact && 'justify-center px-0',
        isActive(href) ? 'bg-[#f1f2f4] text-[#111827]' : 'text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]',
      )}
    >
      {icon}
      {!compact && <span className="truncate">{label}</span>}
    </Link>
  )

  const sidebarBody = (compact: boolean) => (
    <div className="flex h-full min-h-0 flex-col">
      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pt-3">
        {navItems.map((it) => link(it.href, it.label, it.icon, compact))}
      </nav>
      <div className="border-t border-[#e5e7eb] p-2">{link('/settings', 'Settings', <Settings />, compact)}</div>
    </div>
  )

  const brand = (compact: boolean) => (
    <Link href="/" aria-label="DailyDone home" className={cx('flex min-w-0 items-center gap-2 text-[#111827]', compact && 'justify-center')}>
      <Logo compact={compact} />
    </Link>
  )

  return (
    <div className="flex min-h-dvh bg-white text-[#111827]">
      <aside
        className={cx(
          'no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[#e5e7eb] bg-white md:flex',
          collapsed ? 'w-[56px]' : 'w-[212px]',
        )}
      >
        <div className={cx('flex h-14 items-center border-b border-[#e5e7eb] px-3', collapsed ? 'justify-center' : 'justify-between')}>
          {brand(collapsed)}
          {!collapsed && (
            <button type="button" onClick={() => setCollapsed(true)} aria-label="Collapse sidebar" className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
              <ArrowLeftToLine className="size-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button type="button" onClick={() => setCollapsed(false)} aria-label="Expand sidebar" className="mx-auto mt-2 rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
            <ArrowRightToLine className="size-4" />
          </button>
        )}
        {sidebarBody(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-[240px] flex-col border-r border-[#e5e7eb] bg-white">
            <div className="flex h-14 items-center justify-between border-b border-[#e5e7eb] px-4">
              {brand(false)}
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa]">
                <X className="size-4" />
              </button>
            </div>
            {sidebarBody(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-[#e5e7eb] bg-white px-3 sm:px-6 md:hidden">
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className="rounded-md p-2 text-[#6b7280] hover:bg-[#f7f8fa]">
            <MenuIcon className="size-5" />
          </button>
          {brand(true)}
          <span className="text-[13px] font-medium text-[#6b7280]">{prefs.name ? `· ${prefs.name}` : ''}</span>
        </header>

        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  )
}
