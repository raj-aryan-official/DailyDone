import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  Link2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { Priority, Resource, Subject } from '../data'
import { cx } from '../lib/cx'
import { addDays, fromISO, isISODate, type ISODate } from '../lib/dates'
import { getFile, putFile } from '../lib/files'
import { formatDuration, uid } from '../lib/format'
import { faviconFor, formatBytes, MAX_FILE_BYTES, normalizeUrl, typeFromFile } from '../lib/resources'
import { Link, navigate } from '../lib/router'
import type { Action, State } from '../lib/store'
import { useSubjects } from '../lib/subjects'
import { ItemDialog, type ItemDraft, type ItemValues } from './ItemDialog'
import { ResourceViewer } from './ResourceViewer'

const minutesOn = (log: State['log'], date: ISODate) => log.reduce((a, l) => a + (l.date === date ? l.minutes : 0), 0)

const priorityStyle: Record<Priority, string> = {
  high: 'bg-[#fef2f2] text-[#b91c1c]',
  medium: 'bg-[#fffbeb] text-[#b45309]',
  low: 'bg-[#f7f8fa] text-[#6b7280]',
}

export function TodayPage({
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
  const { items, subjects, resources, problems, projects, prefs, log, settings } = state
  const { get } = useSubjects()
  const [selectedDate, setSelectedDate] = useState<ISODate>(isISODate(anchor) ? anchor : today)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<ItemDraft | null>(null)
  const [viewing, setViewing] = useState<Resource | null>(null)
  const [quickTitle, setQuickTitle] = useState('')
  const [quickSubject, setQuickSubject] = useState(() => (subjects.some((s) => s.id === 'academics') ? 'academics' : (subjects[0]?.id ?? '')))
  const [showLinkForm, setShowLinkForm] = useState(false)

  const dayItems = useMemo(
    () =>
      items
        .filter((i) => i.kind === 'session' && i.date === selectedDate)
        .sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99') || a.order - b.order),
    [items, selectedDate],
  )
  const priorities = useMemo(
    () =>
      items
        .filter((i) => i.kind === 'session' && !i.done && i.priority === 'high' && i.date <= selectedDate)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3),
    [items, selectedDate],
  )
  const schedule = dayItems.filter((i) => i.startTime)

  const tasksDone = dayItems.filter((i) => i.done).length
  const tasksTotal = dayItems.length
  const studied = minutesOn(log, selectedDate)
  const solvedOnDay = problems.filter((p) => p.solvedOn === selectedDate && (p.status === 'solved' || p.status === 'revise')).length
  const solvedTotal = problems.filter((p) => p.status === 'solved' || p.status === 'revise').length
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const activeDays = last7.filter((d) => minutesOn(log, d) > 0 || items.some((i) => i.date === d && i.done)).length
  const codingTarget = prefs.dailyCodingTarget

  const deadlines = useMemo(() => {
    const tests = items.filter((i) => i.kind === 'test' && i.date >= selectedDate).map((i) => ({ id: i.id, date: i.date, title: i.title, kind: 'Exam' }))
    const projs = projects.filter((p) => p.deadline && p.deadline >= selectedDate && p.status !== 'completed').map((p) => ({ id: `p-${p.id}`, date: p.deadline!, title: p.name, kind: 'Project' }))
    return [...tests, ...projs].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
  }, [items, projects, selectedDate])

  const revisionItems = items.filter((i) => i.kind === 'session' && i.revisionDate === selectedDate)
  const revisionResources = resources.filter((r) => r.revisionDate === selectedDate && !r.archived)
  const revisionProblems = problems.filter((p) => p.revisionDate === selectedDate)
  const revisionCount = revisionItems.length + revisionResources.length + revisionProblems.length

  const addQuick = () => {
    const title = quickTitle.trim()
    if (!title) return
    dispatch({ type: 'add', items: [{ id: uid(), kind: 'session', subject: quickSubject || subjects[0]?.id || '', title, minutes: 30, date: selectedDate, order: 0, priority: 'medium' }] })
    setQuickTitle('')
    notify(`Added "${title}"`)
  }

  const toggleDone = (id: string, done: boolean) => dispatch({ type: 'setDone', id, done, today })

  const duplicate = (item: (typeof items)[number]) => {
    dispatch({ type: 'add', items: [{ ...item, id: uid(), done: false }] })
    notify(`Duplicated "${item.title}"`)
  }

  const remove = (item: (typeof items)[number]) => {
    const snapshot = state
    dispatch({ type: 'remove', ids: [item.id] })
    notify(`Deleted "${item.title}"`, snapshot)
  }

  const reorder = (item: (typeof items)[number], dir: -1 | 1) => {
    const index = dayItems.findIndex((i) => i.id === item.id)
    const target = index + dir
    if (target < 0 || target >= dayItems.length) return
    dispatch({ type: 'move', id: item.id, date: selectedDate, index: target })
  }

  const saveTask = (values: ItemValues, d: ItemDraft) => {
    if (d.mode === 'create') {
      dispatch({ type: 'add', items: [{ id: uid(), kind: 'session', order: 0, ...values }] })
      notify(`Added "${values.title}"`)
    } else {
      dispatch({ type: 'update', id: d.item.id, patch: values })
      notify(`Saved "${values.title}"`)
    }
    setDialog(null)
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Date header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">
            {selectedDate === today ? 'Today' : fromISO(selectedDate).toLocaleDateString('en-GB', { weekday: 'long' })}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            {fromISO(selectedDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            {prefs.name ? ` · ${prefs.name}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => setSelectedDate(addDays(selectedDate, -1))} aria-label="Previous day">
            <ChevronLeft />
          </button>
          <input type="date" value={selectedDate} onChange={(e) => e.target.value && setSelectedDate(e.target.value)} className="app-input h-8 w-auto" aria-label="Pick a date" />
          <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => setSelectedDate(addDays(selectedDate, 1))} aria-label="Next day">
            <ChevronRight />
          </button>
          <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => setSelectedDate(today)} disabled={selectedDate === today}>
            Today
          </button>
        </div>
      </div>

      {/* Minimal stats */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Tasks done" value={`${tasksDone} / ${tasksTotal}`} hint={tasksTotal ? `${Math.round((tasksDone / tasksTotal) * 100)}% complete` : 'No tasks yet'} />
        <Stat label="Study time" value={studied ? formatDuration(studied) : '0 min'} hint="Logged focus and completed tasks" />
        <Stat label="Coding solved" value={`${solvedOnDay} / ${codingTarget}`} hint={`${solvedTotal} solved in total`} />
        <Stat label="Weekly consistency" value={`${activeDays} / 7 days`} hint="Active days in the last week" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        {/* Main column */}
        <div className="min-w-0 space-y-5">
          {/* Quick add */}
          <section className="app-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Plus className="ml-1 size-4 text-[#6b7280]" />
              <input
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addQuick()
                }}
                placeholder="Quick add a task and press Enter…"
                aria-label="Quick add task"
                className="min-w-[160px] flex-1 border-0 bg-transparent px-1 py-1 text-[14px] outline-none placeholder:text-[#9ca3af]"
              />
              <select value={quickSubject} onChange={(e) => setQuickSubject(e.target.value)} aria-label="Task category" className="app-input h-8 w-auto text-[12.5px]">
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button type="button" className="app-btn app-btn-primary h-8" onClick={addQuick} disabled={!quickTitle.trim()}>
                Add
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between px-1">
              <span className="text-[11.5px] text-[#6b7280]">Adds for {selectedDate === today ? 'today' : selectedDate} with no time set.</span>
              <button type="button" className="text-[12px] font-medium text-[#111827] hover:underline" onClick={() => setDialog({ mode: 'create', date: selectedDate })}>
                More details
              </button>
            </div>
          </section>

          {/* Priorities */}
          <section>
            <SectionTitle title="Today's priorities" count={priorities.length} />
            {priorities.length === 0 ? (
              <p className="app-card px-4 py-4 text-[13px] text-[#6b7280]">No high-priority tasks for this day. Set a task's priority to High to show it here.</p>
            ) : (
              <ul className="space-y-1.5">
                {priorities.map((i) => (
                  <li key={i.id} className="app-card flex items-center gap-3 px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleDone(i.id, !i.done)}
                      aria-label={`Mark ${i.title} done`}
                      className={cx('grid size-4.5 shrink-0 place-items-center rounded border', i.done ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] hover:border-[#111827]')}
                    >
                      {i.done && <Check className="size-3" />}
                    </button>
                    <span className={cx('min-w-0 flex-1 truncate text-[13.5px] font-medium', i.done && 'text-[#6b7280] line-through')}>{i.title}</span>
                    <span className="app-chip">{get(i.subject).name}</span>
                    {i.date < selectedDate && <span className="app-chip bg-[#fef2f2] text-[#b91c1c]">Overdue</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Task list */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <SectionTitle title="Tasks" count={dayItems.length} />
              <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => setDialog({ mode: 'create', date: selectedDate })}>
                <Plus /> New task
              </button>
            </div>
            {dayItems.length === 0 ? (
              <div className="app-card flex flex-col items-center gap-1.5 px-4 py-10 text-center">
                <CalendarDays className="size-5 text-[#9ca3af]" />
                <p className="text-[14px] font-medium">No tasks for this day</p>
                <p className="text-[12.5px] text-[#6b7280]">Use the quick add box above, or open Calendar to plan ahead.</p>
              </div>
            ) : (
              <ul className="app-card divide-y divide-[#e5e7eb]">
                {dayItems.map((item, index) => (
                  <TaskRow
                    key={item.id}
                    item={item}
                    expanded={expandedId === item.id}
                    onToggleExpand={() => setExpandedId(expandedId === item.id ? null : item.id)}
                    subjects={subjects}
                    resources={resources}
                    today={today}
                    selectedDate={selectedDate}
                    dispatch={dispatch}
                    notify={notify}
                    onToggleDone={toggleDone}
                    onEdit={() => setDialog({ mode: 'edit', item })}
                    onDelete={() => remove(item)}
                    onDuplicate={() => duplicate(item)}
                    onMoveUp={() => reorder(item, -1)}
                    onMoveDown={() => reorder(item, 1)}
                    canMoveUp={index > 0}
                    canMoveDown={index < dayItems.length - 1}
                    onOpenResource={setViewing}
                    onFocus={() => navigate(`/focus/${item.id}`)}
                    onAddSubtask={(title) => dispatch({ type: 'update', id: item.id, patch: { subtasks: [...(item.subtasks ?? []), { id: uid(), title, done: false }] } })}
                    onToggleSubtask={(sid, done) => dispatch({ type: 'update', id: item.id, patch: { subtasks: (item.subtasks ?? []).map((s) => (s.id === sid ? { ...s, done } : s)) } })}
                    onRemoveSubtask={(sid) => dispatch({ type: 'update', id: item.id, patch: { subtasks: (item.subtasks ?? []).filter((s) => s.id !== sid) } })}
                    onAddLink={(url, label) => dispatch({ type: 'update', id: item.id, patch: { links: [...(item.links ?? []), { id: uid(), url, label }] } })}
                    onRemoveLink={(lid) => dispatch({ type: 'update', id: item.id, patch: { links: (item.links ?? []).filter((l) => l.id !== lid) } })}
                    onAttachResources={(rids) => dispatch({ type: 'item.attach', id: item.id, resourceIds: rids })}
                    onDetachResource={(rid) => dispatch({ type: 'item.detach', id: item.id, resourceId: rid })}
                    onSetRevision={(date) => {
                      dispatch({ type: 'update', id: item.id, patch: { revisionDate: date } })
                      notify(date ? `Revision set for ${date}` : 'Revision cleared')
                    }}
                    onReschedule={(date) => {
                      dispatch({ type: 'move', id: item.id, date, index: 99 })
                      notify(`Moved to ${date}`)
                    }}
                  />
                ))}
              </ul>
            )}
          </section>

          {/* Time-block schedule */}
          <section>
            <SectionTitle title="Schedule" count={schedule.length} />
            <div className="app-card p-3">
              {schedule.length === 0 ? (
                <p className="text-[13px] text-[#6b7280]">No time blocks yet. Edit a task and set a start and end time to block it here.</p>
              ) : (
                <ul className="space-y-1">
                  {schedule.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] hover:bg-[#f7f8fa]">
                      <span className="w-[88px] shrink-0 tabular-nums text-[#6b7280]">
                        {i.startTime}
                        {i.endTime ? ` – ${i.endTime}` : ''}
                      </span>
                      <span className={cx('min-w-0 flex-1 truncate', i.done && 'text-[#6b7280] line-through')}>{i.title}</span>
                      <span className="app-chip">{get(i.subject).name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* Side column */}
        <aside className="min-w-0 space-y-5">
          {/* Daily coding goal */}
          <section className="app-card p-4">
            <h2 className="text-[13px] font-semibold">Daily coding goal</h2>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[24px] font-semibold tabular-nums">{solvedOnDay}</span>
              <span className="text-[13px] text-[#6b7280]">of {codingTarget} problems</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f1f2f4]">
              <div className="h-full rounded-full bg-[#111827]" style={{ width: `${Math.min(100, (solvedOnDay / Math.max(1, codingTarget)) * 100)}%` }} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[12px] text-[#6b7280]">{solvedTotal} solved in total</span>
              <Link href="/dsa" className="text-[12.5px] font-medium text-[#111827] hover:underline">
                Open DSA tracker
              </Link>
            </div>
          </section>

          {/* Revision */}
          <section className="app-card p-4">
            <h2 className="text-[13px] font-semibold">Revision due {revisionCount > 0 ? `(${revisionCount})` : ''}</h2>
            {revisionCount === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6b7280]">Nothing scheduled for revision on this day.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {revisionItems.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 text-[13px]">
                    <span className="app-chip">Task</span>
                    <button type="button" className={cx('min-w-0 flex-1 truncate text-left hover:underline', i.done && 'text-[#6b7280] line-through')} onClick={() => { setExpandedId(i.id); if (i.date !== selectedDate) setSelectedDate(i.date) }}>
                      {i.title}
                    </button>
                    <button type="button" className="text-[11.5px] text-[#6b7280] hover:text-[#111827]" onClick={() => dispatch({ type: 'update', id: i.id, patch: { revisionDate: undefined } })}>
                      Done
                    </button>
                  </li>
                ))}
                {revisionResources.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-[13px]">
                    <span className="app-chip">Resource</span>
                    <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => setViewing(r)}>
                      {r.title}
                    </button>
                    <button type="button" className="text-[11.5px] text-[#6b7280] hover:text-[#111827]" onClick={() => dispatch({ type: 'resource.update', id: r.id, patch: { revisionDate: undefined } })}>
                      Done
                    </button>
                  </li>
                ))}
                {revisionProblems.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 text-[13px]">
                    <span className="app-chip">Problem</span>
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:underline">
                        {p.title}
                      </a>
                    ) : (
                      <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    )}
                    <button type="button" className="text-[11.5px] text-[#6b7280] hover:text-[#111827]" onClick={() => dispatch({ type: 'problem.save', problem: { ...p, revisionDate: undefined } })}>
                      Done
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming deadlines */}
          <section className="app-card p-4">
            <h2 className="text-[13px] font-semibold">Upcoming deadlines</h2>
            {deadlines.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6b7280]">No exams or project deadlines ahead. Add project deadlines in Projects.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {deadlines.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 text-[13px]">
                    <span className="w-[54px] shrink-0 text-[12px] tabular-nums text-[#6b7280]">{fromISO(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                    <span className="min-w-0 flex-1 truncate">{d.title}</span>
                    <span className="app-chip">{d.kind}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick access */}
          <QuickLinks prefs={prefs} dispatch={dispatch} notify={notify} showForm={showLinkForm} setShowForm={setShowLinkForm} />

          {/* Focus timer */}
          <FocusTimerWidget settings={settings} tasks={dayItems.filter((i) => !i.done)} today={today} dispatch={dispatch} notify={notify} defaultSubject={subjects[0]?.id ?? ''} />
        </aside>
      </div>

      {dialog && (
        <ItemDialog
          draft={dialog}
          resources={resources}
          onClose={() => setDialog(null)}
          onSave={saveTask}
          onDelete={(item) => {
            remove(item)
            setDialog(null)
          }}
        />
      )}
      {viewing && (
        <ResourceViewer
          resource={viewing}
          onClose={() => setViewing(null)}
          onUpdate={(id, patch) => {
            dispatch({ type: 'resource.update', id, patch })
            setViewing((v) => (v && v.id === id ? { ...v, ...patch } : v))
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="app-card px-3.5 py-3">
      <p className="text-[11.5px] font-medium text-[#6b7280]">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 truncate text-[11px] text-[#6b7280]">{hint}</p>
    </div>
  )
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <h2 className="text-[13px] font-semibold tracking-wide text-[#6b7280] uppercase">
      {title}
      {count != null ? ` · ${count}` : ''}
    </h2>
  )
}

/* ------------------------------- Task row ------------------------------- */

function TaskRow({
  item,
  expanded,
  onToggleExpand,
  subjects,
  resources,
  today,
  selectedDate,
  dispatch,
  notify,
  onToggleDone,
  onEdit,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  onOpenResource,
  onFocus,
  onAddSubtask,
  onToggleSubtask,
  onRemoveSubtask,
  onAddLink,
  onRemoveLink,
  onAttachResources,
  onDetachResource,
  onSetRevision,
  onReschedule,
}: {
  item: State['items'][number]
  expanded: boolean
  onToggleExpand: () => void
  subjects: Subject[]
  resources: Resource[]
  today: ISODate
  selectedDate: ISODate
  dispatch: (a: Action) => void
  notify: (message: string, undo?: State) => void
  onToggleDone: (id: string, done: boolean) => void
  onEdit: () => void
  onDelete: () => void
  onDuplicate: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  onOpenResource: (r: Resource) => void
  onFocus: () => void
  onAddSubtask: (title: string) => void
  onToggleSubtask: (id: string, done: boolean) => void
  onRemoveSubtask: (id: string) => void
  onAddLink: (url: string, label?: string) => void
  onRemoveLink: (id: string) => void
  onAttachResources: (ids: string[]) => void
  onDetachResource: (id: string) => void
  onSetRevision: (date: string | undefined) => void
  onReschedule: (date: string) => void
}) {
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkLabel, setLinkLabel] = useState('')
  const [linkError, setLinkError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [attachPick, setAttachPick] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const priority: Priority = item.priority ?? 'medium'
  const category = subjects.find((s) => s.id === item.subject)
  const doneSubs = item.subtasks?.filter((s) => s.done).length ?? 0
  const attached = (item.resourceIds ?? []).map((id) => resources.find((r) => r.id === id)).filter(Boolean) as Resource[]
  const availableToAttach = resources.filter((r) => !r.archived && !(item.resourceIds ?? []).includes(r.id))

  const submitLink = () => {
    const url = normalizeUrl(linkUrl)
    if (!url) {
      setLinkError('Enter a valid website address.')
      return
    }
    onAddLink(url, linkLabel.trim() || undefined)
    setLinkUrl('')
    setLinkLabel('')
    setLinkError('')
  }

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return
    setUploading(true)
    const attached: string[] = []
    let lastName = ''
    try {
      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) {
          notify(`${file.name} is too large. Limit is ${formatBytes(MAX_FILE_BYTES)}.`)
          continue
        }
        try {
          const fileId = uid()
          await putFile({ id: fileId, blob: file, name: file.name, type: file.type || 'application/octet-stream' })
          const resource: Resource = {
            id: uid(),
            title: file.name.replace(/\.[^.]+$/, ''),
            type: typeFromFile(file),
            fileId,
            fileName: file.name,
            fileSize: file.size,
            mime: file.type,
            tags: [],
            addedAt: new Date().toISOString(),
            status: 'unread',
          }
          dispatch({ type: 'resource.save', resource })
          attached.push(resource.id)
          lastName = file.name
        } catch {
          notify(`Could not store ${file.name}`)
        }
      }
      if (attached.length) {
        onAttachResources(attached)
        notify(attached.length === 1 ? `Attached ${lastName}` : `Attached ${attached.length} files`)
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <li className="min-w-0">
      <div className="flex items-start gap-2.5 px-3.5 py-2.5">
        <span className={cx('mt-0.5 h-4 w-[3px] shrink-0 rounded-full', priority === 'high' ? 'bg-[#dc2626]' : priority === 'medium' ? 'bg-[#f59e0b]' : 'bg-[#d1d5db]')} aria-hidden />
        <button
          type="button"
          onClick={() => onToggleDone(item.id, !item.done)}
          aria-label={item.done ? `Mark ${item.title} not done` : `Mark ${item.title} done`}
          className={cx('mt-0.5 grid size-4.5 shrink-0 place-items-center rounded border', item.done ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] hover:border-[#111827]')}
        >
          {item.done && <Check className="size-3" />}
        </button>
        <button type="button" onClick={onToggleExpand} aria-expanded={expanded} className="min-w-0 flex-1 text-left">
          <p className={cx('truncate text-[14px] font-medium', item.done && 'text-[#6b7280] line-through')}>{item.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#6b7280]">
            {category && <span className="app-chip">{category.name}</span>}
            <span className={cx('app-chip', priorityStyle[priority])}>{priority}</span>
            {item.startTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {item.startTime}
                {item.endTime ? `–${item.endTime}` : ''}
              </span>
            )}
            {item.subtasks?.length ? (
              <span>
                {doneSubs}/{item.subtasks.length} subtasks
              </span>
            ) : null}
            {item.links?.length ? (
              <span className="inline-flex items-center gap-1">
                <Link2 className="size-3" />
                {item.links.length}
              </span>
            ) : null}
            {attached.length ? (
              <span className="inline-flex items-center gap-1">
                <FileText className="size-3" />
                {attached.length}
              </span>
            ) : null}
            {item.revisionDate && item.revisionDate !== selectedDate ? <span className="app-chip">Revise {item.revisionDate}</span> : null}
          </div>
        </button>
        <button type="button" onClick={onToggleExpand} aria-label={expanded ? `Collapse ${item.title}` : `Expand ${item.title}`} className="rounded-md p-1.5 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
          <ChevronDown className={cx('size-4 transition-transform', expanded && 'rotate-180')} />
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 border-t border-[#e5e7eb] bg-[#fafbfc] px-3.5 py-3.5 text-[13px]">
          {/* Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className="app-btn app-btn-secondary h-8" onClick={onEdit}>
              <Pencil /> Edit
            </button>
            <button type="button" className="app-btn app-btn-secondary h-8" onClick={onFocus}>
              <Play /> Focus
            </button>
            <button type="button" className="app-btn app-btn-secondary h-8" onClick={onDuplicate}>
              <Copy /> Duplicate
            </button>
            <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={onMoveUp} disabled={!canMoveUp} aria-label="Move up">
              <ArrowUp />
            </button>
            <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={onMoveDown} disabled={!canMoveDown} aria-label="Move down">
              <ArrowDown />
            </button>
            <label className="ml-auto flex items-center gap-1.5 text-[12px] text-[#6b7280]">
              Reschedule
              <input type="date" value={item.date} onChange={(e) => e.target.value && onReschedule(e.target.value)} className="app-input h-8 w-auto py-0 text-[12.5px]" aria-label="Reschedule task date" />
            </label>
            <button type="button" className="app-btn app-btn-danger h-8" onClick={onDelete}>
              <Trash2 /> Delete
            </button>
          </div>

          {item.notes && <p className="whitespace-pre-wrap text-[#374151]">{item.notes}</p>}

          {/* Revision */}
          <div>
            <p className="app-label">Revision</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'Tomorrow', days: 1 },
                { label: 'After 3 days', days: 3 },
                { label: 'After 7 days', days: 7 },
              ].map((o) => (
                <button
                  key={o.days}
                  type="button"
                  className={cx('app-btn h-7 border px-2 text-[12px]', item.revisionDate === addDays(today, o.days) ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#e5e7eb] bg-white text-[#374151] hover:bg-[#f7f8fa]')}
                  onClick={() => onSetRevision(addDays(today, o.days))}
                >
                  {o.label}
                </button>
              ))}
              <input type="date" value={item.revisionDate ?? ''} onChange={(e) => onSetRevision(e.target.value || undefined)} className="app-input h-7 w-auto py-0 text-[12px]" aria-label="Custom revision date" />
              {item.revisionDate && (
                <button type="button" className="text-[12px] text-[#6b7280] hover:text-[#111827]" onClick={() => onSetRevision(undefined)}>
                  Clear ({item.revisionDate})
                </button>
              )}
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <p className="app-label">Subtasks</p>
            {item.subtasks?.length ? (
              <ul className="mb-2 space-y-1">
                {item.subtasks.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5">
                    <input type="checkbox" checked={s.done} onChange={(e) => onToggleSubtask(s.id, e.target.checked)} />
                    <span className={cx('flex-1', s.done && 'text-[#6b7280] line-through')}>{s.title}</span>
                    <button type="button" aria-label={`Remove subtask ${s.title}`} onClick={() => onRemoveSubtask(s.id)} className="text-[#6b7280] hover:text-[#111827]">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex gap-2">
              <input
                value={subtaskTitle}
                onChange={(e) => setSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && subtaskTitle.trim()) {
                    onAddSubtask(subtaskTitle.trim())
                    setSubtaskTitle('')
                  }
                }}
                placeholder="Add a subtask"
                className="app-input h-8 flex-1"
              />
              <button
                type="button"
                className="app-btn app-btn-secondary h-8"
                onClick={() => {
                  if (!subtaskTitle.trim()) return
                  onAddSubtask(subtaskTitle.trim())
                  setSubtaskTitle('')
                }}
              >
                <Plus /> Add
              </button>
            </div>
          </div>

          {/* Links */}
          <div>
            <p className="app-label">Website links</p>
            {item.links?.length ? (
              <ul className="mb-2 space-y-1">
                {item.links.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5">
                    <Link2 className="size-3.5 shrink-0 text-[#6b7280]" />
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[#111827] hover:underline">
                      {l.label || l.url}
                    </a>
                    <button type="button" aria-label={`Remove link ${l.url}`} onClick={() => onRemoveLink(l.id)} className="text-[#6b7280] hover:text-[#111827]">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-[1fr_130px_auto]">
              <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="Paste any website URL" className="app-input h-8" />
              <input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Label" className="app-input h-8" />
              <button type="button" className="app-btn app-btn-secondary h-8" onClick={submitLink}>
                <Plus /> Add link
              </button>
            </div>
            {linkError && <p className="mt-1 text-[12px] text-[#b91c1c]">{linkError}</p>}
          </div>

          {/* Attachments */}
          <div>
            <p className="app-label">Files and notes</p>
            {attached.length ? (
              <ul className="mb-2 space-y-1">
                {attached.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5">
                    <FileText className="size-3.5 shrink-0 text-[#6b7280]" />
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <span className="app-chip">{r.type}</span>
                    <button type="button" className="app-btn app-btn-ghost h-7 px-2 text-[12px]" onClick={() => onOpenResource(r)}>
                      {r.fileId ? 'Preview' : r.url ? 'Open' : 'View'}
                    </button>
                    {r.fileId && (
                      <button
                        type="button"
                        className="app-btn app-btn-ghost h-7 px-2 text-[12px]"
                        onClick={async () => {
                          const stored = await getFile(r.fileId!)
                          if (!stored) {
                            notify('File is not stored on this device')
                            return
                          }
                          const url = URL.createObjectURL(stored.blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = stored.name || r.fileName || r.title
                          a.click()
                          setTimeout(() => URL.revokeObjectURL(url), 3000)
                        }}
                      >
                        <Download /> Download
                      </button>
                    )}
                    <button type="button" className="app-btn app-btn-ghost h-7 px-2 text-[12px]" onClick={() => onDetachResource(r.id)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={attachPick}
                onChange={(e) => {
                  if (!e.target.value) return
                  onAttachResources([e.target.value])
                  setAttachPick('')
                }}
                className="app-input h-8 w-auto max-w-[220px] text-[12.5px]"
                aria-label="Attach from library"
              >
                <option value="">Attach from library…</option>
                {availableToAttach.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.csv"
                onChange={(e) => {
                  const files = e.target.files
                  if (files) void uploadFiles(Array.from(files))
                  e.target.value = ''
                }}
              />
              <button type="button" className="app-btn app-btn-secondary h-8" onClick={() => fileRef.current?.click()} disabled={uploading}>
                <Upload /> {uploading ? 'Uploading…' : 'Upload PDF or PPT'}
              </button>
              <Link href="/resources" className="text-[12px] text-[#6b7280] hover:text-[#111827] hover:underline">
                Manage library
              </Link>
            </div>
          </div>
        </div>
      )}
    </li>
  )
}

/* ------------------------------ Quick links ------------------------------ */

function QuickLinks({
  prefs,
  dispatch,
  notify,
  showForm,
  setShowForm,
}: {
  prefs: State['prefs']
  dispatch: (a: Action) => void
  notify: (message: string) => void
  showForm: boolean
  setShowForm: (v: boolean) => void
}) {
  const links = prefs.quickLinks
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [managing, setManaging] = useState(false)

  const save = (next: typeof links) => dispatch({ type: 'prefs', patch: { quickLinks: next } })

  const add = () => {
    const normalized = normalizeUrl(url)
    if (!normalized) {
      setError('Enter a valid website address.')
      return
    }
    const name = label.trim() || new URL(normalized).hostname.replace(/^www\./, '')
    save([...links, { id: uid(), label: name, url: normalized }])
    setLabel('')
    setUrl('')
    setError('')
  }

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= links.length) return
    const next = [...links]
    const [it] = next.splice(index, 1)
    next.splice(target, 0, it!)
    save(next)
  }

  return (
    <section className="app-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold">Quick access</h2>
        <div className="flex items-center gap-2">
          {links.length > 0 && (
            <button type="button" className="text-[12px] text-[#6b7280] hover:text-[#111827]" onClick={() => setManaging((m) => !m)}>
              {managing ? 'Done' : 'Manage'}
            </button>
          )}
          <button type="button" className="text-[12px] font-medium text-[#111827] hover:underline" onClick={() => setShowForm(!showForm)} aria-expanded={showForm}>
            {showForm ? 'Close' : 'Add'}
          </button>
        </div>
      </div>

      {links.length === 0 ? (
        <p className="mt-2 text-[12.5px] text-[#6b7280]">Pin your favourite sites here: LeetCode, GitHub, GeeksforGeeks, YouTube, your college portal.</p>
      ) : managing ? (
        <ul className="mt-2 space-y-1.5">
          {links.map((l, i) => (
            <li key={l.id} className="flex items-center gap-1.5">
              <span className="min-w-0 flex-1 truncate text-[12.5px]">{l.label}</span>
              <button type="button" className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${l.label} up`}>
                <ArrowUp className="size-3.5" />
              </button>
              <button type="button" className="rounded p-1 text-[#6b7280] hover:bg-[#f7f8fa] disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label={`Move ${l.label} down`}>
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                className="rounded p-1 text-[#6b7280] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                onClick={() => {
                  save(links.filter((x) => x.id !== l.id))
                  notify(`Removed ${l.label}`)
                }}
                aria-label={`Remove ${l.label}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {links.map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              title={l.url}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-white px-2 py-1.5 text-[12.5px] font-medium text-[#111827] hover:bg-[#f7f8fa]"
            >
              <img
                src={faviconFor(l.url)}
                alt=""
                className="size-3.5 rounded-sm"
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
              />
              {l.label}
            </a>
          ))}
        </div>
      )}

      {showForm && (
        <div className="mt-3 space-y-2 border-t border-[#e5e7eb] pt-3">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://leetcode.com" className="app-input h-8" aria-label="Quick link URL" />
          <div className="flex gap-2">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name" className="app-input h-8 flex-1" aria-label="Quick link name" />
            <button type="button" className="app-btn app-btn-primary h-8" onClick={add}>
              <Plus /> Add
            </button>
          </div>
          {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
        </div>
      )}
    </section>
  )
}

/* ------------------------------ Focus timer ------------------------------ */

function FocusTimerWidget({
  settings,
  tasks,
  today,
  dispatch,
  notify,
  defaultSubject,
}: {
  settings: State['settings']
  tasks: State['items']
  today: ISODate
  dispatch: (a: Action) => void
  notify: (message: string) => void
  defaultSubject: string
}) {
  const [mode, setMode] = useState<'focus' | 'break'>('focus')
  const [minutes, setMinutes] = useState(settings.focusMinutes)
  const [remaining, setRemaining] = useState(settings.focusMinutes * 60)
  const [running, setRunning] = useState(false)
  const [taskId, setTaskId] = useState('')
  const [custom, setCustom] = useState('')

  // Keep the timer in step with the saved durations when idle.
  useEffect(() => {
    if (!running) {
      const next = mode === 'focus' ? settings.focusMinutes : settings.breakMinutes
      setMinutes(next)
      setRemaining(next * 60)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.focusMinutes, settings.breakMinutes, mode])

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000)
    return () => clearInterval(t)
  }, [running])

  useEffect(() => {
    if (remaining > 0 || !running) return
    setRunning(false)
    if (mode === 'focus') {
      const logged = Math.max(1, Math.round(minutes))
      const task = tasks.find((i) => i.id === taskId)
      dispatch({ type: 'logFocus', subject: task?.subject ?? defaultSubject, minutes: logged, date: today, itemId: task?.id })
      notify(`Focus session done: logged ${logged} min`)
      setMode('break')
    } else {
      notify('Break over. Ready for the next focus block.')
      setMode('focus')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, running])

  const setDuration = (min: number) => {
    if (!Number.isFinite(min) || min < 1 || min > 180) return
    setMode('focus')
    setMinutes(min)
    setRemaining(min * 60)
    setRunning(false)
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0')
  const ss = String(remaining % 60).padStart(2, '0')

  return (
    <section className="app-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold">Focus timer</h2>
        <span className="app-chip">{mode === 'focus' ? 'Focus' : 'Break'}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[30px] font-semibold tabular-nums tracking-tight" aria-live="polite">
          {mm}:{ss}
        </span>
        <div className="flex gap-1.5">
          <button type="button" className="app-btn app-btn-primary h-8" onClick={() => setRunning((r) => !r)}>
            {running ? <Square /> : <Play />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            className="app-btn app-btn-secondary h-8 px-2"
            onClick={() => {
              setRunning(false)
              setRemaining((mode === 'focus' ? minutes : settings.breakMinutes) * 60)
            }}
            aria-label="Reset timer"
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button type="button" className="app-btn app-btn-secondary h-7 px-2 text-[12px]" onClick={() => setDuration(25)}>
          25 min
        </button>
        <button
          type="button"
          className="app-btn app-btn-secondary h-7 px-2 text-[12px]"
          onClick={() => {
            setRunning(false)
            setMode('break')
            setMinutes(settings.breakMinutes)
            setRemaining(settings.breakMinutes * 60)
          }}
        >
          {settings.breakMinutes} min break
        </button>
        <div className="flex items-center gap-1">
          <input type="number" min={1} max={180} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Custom" className="app-input h-7 w-[68px] py-0 text-[12px]" aria-label="Custom focus minutes" />
          <button type="button" className="app-btn app-btn-secondary h-7 px-2 text-[12px]" onClick={() => setDuration(Number(custom))}>
            Set
          </button>
        </div>
      </div>
      <label className="mt-2.5 block">
        <span className="app-label">Current task</span>
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="app-input h-8 text-[12.5px]">
          <option value="">No task selected</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-[11.5px] text-[#6b7280]">Focus minutes count towards your study time when a session finishes.</p>
    </section>
  )
}

