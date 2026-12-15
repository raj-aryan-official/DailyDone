import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'

import { cx } from '../lib/cx'
import { addDays, addMonths, dayRange, fromISO, isISODate, monthLabel, monthStart, weekLabel, weekStart, type ISODate } from '../lib/dates'
import { uid } from '../lib/format'
import { navigate } from '../lib/router'
import type { Action, State } from '../lib/store'
import { ItemDialog, type ItemDraft } from './ItemDialog'

type Entry = { id: string; label: string; kind: 'task' | 'test' | 'revision' | 'deadline'; done?: boolean; draggable: boolean; itemId?: string }

export function CalendarPage({
  state,
  dispatch,
  today,
  notify,
  anchor,
}: {
  state: State
  dispatch: (a: Action) => void
  today: ISODate
  notify: (message: string, undo?: State) => void
  anchor: string | null
}) {
  const { items, resources, projects } = state
  const [view, setView] = useState<'week' | 'month'>('week')
  const [cursor, setCursor] = useState<ISODate>(isISODate(anchor) ? anchor : today)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<ItemDraft | null>(null)

  const byDay = useMemo(() => {
    const m = new Map<ISODate, Entry[]>()
    const push = (date: ISODate, e: Entry) => {
      const list = m.get(date) ?? []
      list.push(e)
      m.set(date, list)
    }
    for (const i of items) {
      if (i.date < '2000-01-01') continue
      push(i.date, { id: i.id, label: i.title + (i.startTime ? ` · ${i.startTime}` : ''), kind: i.kind === 'test' ? 'test' : 'task', done: i.done, draggable: true, itemId: i.id })
    }
    for (const r of resources) {
      if (r.revisionDate && !r.archived) push(r.revisionDate, { id: `r-${r.id}`, label: `Revise: ${r.title}`, kind: 'revision', draggable: false })
    }
    for (const p of projects) {
      if (p.deadline && p.status !== 'completed') push(p.deadline, { id: `p-${p.id}`, label: `Deadline: ${p.name}`, kind: 'deadline', draggable: false })
    }
    for (const list of m.values()) {
      list.sort((a, b) => {
        const rank = { test: 0, deadline: 1, task: 2, revision: 3 }
        return rank[a.kind] - rank[b.kind]
      })
    }
    return m
  }, [items, resources, projects])

  const days = view === 'week' ? dayRange(weekStart(cursor), addDays(weekStart(cursor), 6)) : dayRange(weekStart(monthStart(cursor)), addDays(weekStart(monthStart(cursor)), 41))
  const outsideMonth = (d: ISODate) => fromISO(d).getMonth() !== fromISO(monthStart(cursor)).getMonth()

  const step = (dir: -1 | 1) => setCursor(view === 'week' ? addDays(cursor, 7 * dir) : addMonths(cursor, dir))

  const dropOn = (date: ISODate) => {
    if (!dragId) return
    const item = items.find((i) => i.id === dragId)
    if (!item) return
    dispatch({ type: 'move', id: dragId, date, index: 99 })
    notify(`Moved "${item.title}" to ${date}`)
    setDragId(null)
  }

  const addOnDay = (date: ISODate) => setDialog({ mode: 'create', date })

  const TaskList = ({ date, limit }: { date: ISODate; limit?: number }) => {
    const list = byDay.get(date) ?? []
    const shown = limit ? list.slice(0, limit) : list
    return (
      <>
        {shown.map((e) => (
          <button
            key={e.id}
            type="button"
            draggable={e.draggable}
            onDragStart={(ev) => {
              if (!e.itemId) return
              ev.dataTransfer.setData('text/plain', e.itemId)
              ev.dataTransfer.effectAllowed = 'move'
              setDragId(e.itemId)
            }}
            onDragEnd={() => setDragId(null)}
            onClick={() => navigate(`/today?d=${date}`)}
            title={`${e.label} · click to open the day`}
            className={cx(
              'block w-full truncate rounded-md px-1.5 py-1 text-left text-[12px] leading-tight transition-colors',
              e.draggable && 'cursor-grab active:cursor-grabbing',
              e.kind === 'test' && 'bg-[#fef2f2] text-[#b91c1c]',
              e.kind === 'deadline' && 'bg-[#fff7ed] text-[#c2410c]',
              e.kind === 'revision' && 'bg-[#f0fdf4] text-[#15803d]',
              e.kind === 'task' && 'bg-[#f7f8fa] text-[#111827] hover:bg-[#eef0f3]',
              e.done && 'text-[#9ca3af] line-through',
            )}
          >
            {e.label}
          </button>
        ))}
        {limit && list.length > limit && <p className="px-1.5 pt-0.5 text-[11px] text-[#6b7280]">+{list.length - limit} more</p>}
      </>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Calendar</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">{view === 'week' ? weekLabel(weekStart(cursor)) : monthLabel(cursor)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => step(-1)} aria-label={view === 'week' ? 'Previous week' : 'Previous month'}>
            <ChevronLeft />
          </button>
          <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => setCursor(today)}>
            Today
          </button>
          <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => step(1)} aria-label={view === 'week' ? 'Next week' : 'Next month'}>
            <ChevronRight />
          </button>
          <div className="ml-1 flex overflow-hidden rounded-lg border border-[#e5e7eb]">
            {(['week', 'month'] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={cx('h-8 px-3 text-[12.5px] font-medium capitalize', view === v ? 'bg-[#111827] text-white' : 'bg-white text-[#374151] hover:bg-[#f7f8fa]')}>
                {v}
              </button>
            ))}
          </div>
          <button type="button" className="app-btn app-btn-primary h-8" onClick={() => addOnDay(cursor)}>
            <Plus /> Add task
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-[#6b7280]">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#f7f8fa] ring-1 ring-[#e5e7eb]" /> Task</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#fef2f2] ring-1 ring-[#fecaca]" /> Exam</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#fff7ed] ring-1 ring-[#fed7aa]" /> Project deadline</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#f0fdf4] ring-1 ring-[#bbf7d0]" /> Revision</span>
        <span className="ml-auto hidden sm:inline">Drag a task onto another day to reschedule it. Click a day to open its planner.</span>
      </div>

      {view === 'week' ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {days.map((d) => (
            <div
              key={d}
              onDragOver={(e) => {
                if (dragId) e.preventDefault()
              }}
              onDrop={(e) => {
                e.preventDefault()
                dropOn(d)
              }}
              className={cx('flex min-h-[130px] min-w-0 flex-col rounded-lg border p-1.5', d === today ? 'border-[#111827]' : 'border-[#e5e7eb]', dragId && 'bg-[#fafbfc]')}
            >
              <div className="mb-1 flex items-center justify-between px-1">
                <button type="button" onClick={() => navigate(`/today?d=${d}`)} className="text-left text-[12px] hover:underline">
                  <span className={cx('font-semibold uppercase', d === today ? 'text-[#111827]' : 'text-[#6b7280]')}>{fromISO(d).toLocaleDateString('en-GB', { weekday: 'short' })}</span>{' '}
                  <span className={cx('text-[13px] font-semibold tabular-nums', d === today ? 'text-[#111827]' : 'text-[#374151]')}>{fromISO(d).getDate()}</span>
                </button>
                <button type="button" onClick={() => addOnDay(d)} aria-label={`Add task on ${d}`} className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
                  <Plus className="size-3.5" />
                </button>
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <TaskList date={d} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 gap-px rounded-t-lg border border-[#e5e7eb] bg-[#e5e7eb] text-center text-[11.5px] font-medium text-[#6b7280]">
              {days.slice(0, 7).map((d) => (
                <div key={d} className="bg-white px-2 py-2 uppercase">
                  {fromISO(d).toLocaleDateString('en-GB', { weekday: 'short' })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px border-x border-b border-[#e5e7eb] bg-[#e5e7eb]">
              {days.map((d) => (
                <div
                  key={d}
                  onDragOver={(e) => {
                    if (dragId) e.preventDefault()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    dropOn(d)
                  }}
                  className={cx('flex min-h-[108px] min-w-0 flex-col bg-white p-1.5', outsideMonth(d) && 'bg-[#fafbfc]')}
                >
                  <div className="mb-1 flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/today?d=${d}`)}
                      className={cx(
                        'grid size-6 place-items-center rounded-full text-[12px] font-medium tabular-nums hover:bg-[#f1f2f4]',
                        d === today ? 'bg-[#111827] text-white hover:bg-[#111827]' : outsideMonth(d) ? 'text-[#9ca3af]' : 'text-[#374151]',
                      )}
                    >
                      {fromISO(d).getDate()}
                    </button>
                    <button type="button" onClick={() => addOnDay(d)} aria-label={`Add task on ${d}`} className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
                      <Plus className="size-3" />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <TaskList date={d} limit={3} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {dialog && (
        <ItemDialog
          draft={dialog}
          resources={resources}
          onClose={() => setDialog(null)}
          onSave={(values, d) => {
            if (d.mode === 'create') {
              dispatch({ type: 'add', items: [{ id: uid(), kind: 'session', order: 0, ...values }] })
              notify(`Added "${values.title}"`)
            } else {
              dispatch({ type: 'update', id: d.item.id, patch: values })
              notify(`Saved "${values.title}"`)
            }
            setDialog(null)
          }}
          onDelete={(item) => {
            const snapshot = state
            dispatch({ type: 'remove', ids: [item.id] })
            notify(`Deleted "${item.title}"`, snapshot)
            setDialog(null)
          }}
        />
      )}
    </div>
  )
}
