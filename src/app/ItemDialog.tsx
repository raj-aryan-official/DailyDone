import { Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input, Segmented } from '../components/Field'
import type { Item, Priority, Resource, Subtask, TaskLink } from '../data'
import { longDayLabel, type ISODate } from '../lib/dates'
import { uid } from '../lib/format'
import { normalizeUrl } from '../lib/resources'
import { useSubjects } from '../lib/subjects'

export type ItemDraft = { mode: 'create'; date: ISODate; title?: string } | { mode: 'edit'; item: Item }

export type ItemValues = Pick<Item, 'subject' | 'title' | 'subtitle' | 'minutes' | 'date' | 'priority' | 'notes' | 'subtasks' | 'resourceIds' | 'revisionDate' | 'startTime' | 'endTime' | 'links'>

function minutesBetween(start?: string, end?: string): number | undefined {
  if (!start || !end) return undefined
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return undefined
  const diff = eh! * 60 + em! - (sh! * 60 + sm!)
  return diff > 0 ? diff : undefined
}

export function ItemDialog({
  draft,
  resources,
  onClose,
  onSave,
  onDelete,
}: {
  draft: ItemDraft | null
  resources: Resource[]
  onClose: () => void
  onSave: (values: ItemValues, draft: ItemDraft) => void
  onDelete: (item: Item) => void
}) {
  const editing = draft?.mode === 'edit' ? draft.item : null
  const isTest = editing?.kind === 'test'
  const { list, get } = useSubjects()
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('academics')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [notes, setNotes] = useState('')
  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [newSubtask, setNewSubtask] = useState('')
  const [links, setLinks] = useState<TaskLink[]>([])
  const [linkUrl, setLinkUrl] = useState('')
  const [linkLabel, setLinkLabel] = useState('')
  const [linkError, setLinkError] = useState('')
  const [resourceIds, setResourceIds] = useState<string[]>([])
  const [revisionDate, setRevisionDate] = useState('')

  useEffect(() => {
    if (!draft) return
    const it = draft.mode === 'edit' ? draft.item : null
    const fallback = list.some((s) => s.id === 'academics') ? 'academics' : (list[0]?.id ?? '')
    setTitle(it?.title ?? (draft.mode === 'create' ? (draft.title ?? '') : ''))
    setSubject(it?.subject ?? fallback)
    setDate(it?.date ?? (draft.mode === 'create' ? draft.date : ''))
    setStartTime(it?.startTime ?? '')
    setEndTime(it?.endTime ?? '')
    setPriority(it?.priority ?? 'medium')
    setNotes(it?.notes ?? '')
    setSubtasks(it?.subtasks ?? [])
    setNewSubtask('')
    setLinks(it?.links ?? [])
    setLinkUrl('')
    setLinkLabel('')
    setLinkError('')
    setResourceIds(it?.resourceIds ?? [])
    setRevisionDate(it?.revisionDate ?? '')
    // Reset only when a new draft opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const addSubtask = () => {
    const t = newSubtask.trim()
    if (!t) return
    setSubtasks((s) => [...s, { id: uid(), title: t, done: false }])
    setNewSubtask('')
  }

  const addLink = () => {
    const url = normalizeUrl(linkUrl)
    if (!url) {
      setLinkError('Enter a valid website address, e.g. leetcode.com/problems/two-sum')
      return
    }
    setLinks((l) => [...l, { id: uid(), url, label: linkLabel.trim() || undefined }])
    setLinkUrl('')
    setLinkLabel('')
    setLinkError('')
  }

  const save = () => {
    if (!draft) return
    const fallback = `${get(subject).name} task`
    const minutes = isTest ? 0 : minutesBetween(startTime || undefined, endTime || undefined) ?? editing?.minutes ?? 30
    onSave(
      {
        subject,
        title: title.trim() || fallback,
        subtitle: editing?.subtitle,
        minutes,
        date,
        priority,
        notes: notes.trim() || undefined,
        subtasks: subtasks.length ? subtasks : undefined,
        resourceIds: resourceIds.length ? resourceIds : undefined,
        revisionDate: revisionDate || undefined,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        links: links.length ? links : undefined,
      },
      draft,
    )
  }

  const available = resources.filter((r) => !r.archived)

  return (
    <Dialog
      open={!!draft}
      onClose={onClose}
      title={editing ? (isTest ? 'Edit exam or deadline' : 'Edit task') : 'New task'}
      description={date ? longDayLabel(date) : undefined}
      width={560}
      footer={
        <>
          {editing && (
            <Button variant="danger" onClick={() => onDelete(editing)} className="mr-auto">
              <Trash2 /> Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} className={editing ? undefined : 'ml-auto'}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save' : 'Add task'}</Button>
        </>
      }
    >
      <form
        className="space-y-4 pb-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="Title">
          <Input data-autofocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Learn Binary Search" />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category">
            <select className="app-input h-10" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {list.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} required />
          </Field>
        </div>

        {!isTest && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start time" hint="Optional">
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <Field label="End time" hint="Optional">
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </Field>
            </div>

            <div>
              <span className="app-label">Priority</span>
              <Segmented name="Priority" value={priority} options={['low', 'medium', 'high'] as Priority[]} onChange={setPriority} format={(p) => p[0]!.toUpperCase() + p.slice(1)} />
            </div>

            <Field label="Notes" hint="Optional">
              <textarea className="app-input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What to cover, doubts, page numbers…" />
            </Field>

            <div>
              <span className="app-label">Subtasks</span>
              {subtasks.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {subtasks.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 rounded-lg border border-[#e5e7eb] px-2.5 py-1.5 text-[13px]">
                      <input type="checkbox" checked={s.done} onChange={(e) => setSubtasks((l) => l.map((x) => (x.id === s.id ? { ...x, done: e.target.checked } : x)))} />
                      <span className={s.done ? 'flex-1 text-[#6b7280] line-through' : 'flex-1'}>{s.title}</span>
                      <button type="button" aria-label={`Remove subtask ${s.title}`} onClick={() => setSubtasks((l) => l.filter((x) => x.id !== s.id))} className="text-[#6b7280] hover:text-[#111827]">
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addSubtask()
                    }
                  }}
                  placeholder="Add a subtask"
                />
                <Button variant="secondary" onClick={addSubtask} className="h-10 shrink-0">
                  <Plus /> Add
                </Button>
              </div>
            </div>

            <div>
              <span className="app-label">Website links</span>
              {links.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {links.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 rounded-lg border border-[#e5e7eb] px-2.5 py-1.5 text-[13px]">
                      <span className="min-w-0 flex-1 truncate">{l.label || l.url}</span>
                      <button type="button" aria-label={`Remove link ${l.url}`} onClick={() => setLinks((x) => x.filter((y) => y.id !== l.id))} className="text-[#6b7280] hover:text-[#111827]">
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
                <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="Paste any URL" />
                <Input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Label (optional)" />
                <Button variant="secondary" onClick={addLink} className="h-10">
                  <Plus /> Add
                </Button>
              </div>
              {linkError && <p className="mt-1 text-[12px] text-[#b91c1c]">{linkError}</p>}
            </div>

            <div>
              <span className="app-label">Attach files from library</span>
              {available.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#e5e7eb] px-3 py-2.5 text-[13px] text-[#6b7280]">No files or notes in the library yet. Upload them in Resources, then attach them here.</p>
              ) : (
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#e5e7eb] p-2">
                  {available.slice(0, 80).map((r) => (
                    <label key={r.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[13px] hover:bg-[#f7f8fa]">
                      <input type="checkbox" checked={resourceIds.includes(r.id)} onChange={(e) => setResourceIds((ids) => (e.target.checked ? [...ids, r.id] : ids.filter((x) => x !== r.id)))} />
                      <span className="min-w-0 flex-1 truncate">{r.title}</span>
                      <span className="shrink-0 text-[11px] text-[#6b7280] uppercase">{r.type}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <Field label="Revision date" hint="Optional">
              <Input type="date" value={revisionDate} onChange={(e) => setRevisionDate(e.target.value)} />
            </Field>
          </>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
