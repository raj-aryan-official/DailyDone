import { ExternalLink, FileText, Grid2x2, FolderPlus, List, Pencil, Plus, Search, Star, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import { resourceTypeLabels, type Resource, type ResourceType } from '../data'
import { cx } from '../lib/cx'
import { addDays, isISODate, todayISO } from '../lib/dates'
import { deleteFile, putFile } from '../lib/files'
import { uid } from '../lib/format'
import { faviconFor, formatBytes, formatDateAdded, hostOf, MAX_FILE_BYTES, typeFromFile } from '../lib/resources'
import type { Action, State } from '../lib/store'
import { useSubjects } from '../lib/subjects'
import { ResourceDialog } from './ResourceDialog'
import { ResourceViewer } from './ResourceViewer'

type DialogState = { open: boolean; resource: Resource | null; mode: 'link' | 'file' | 'note' }
type UploadItem = { id: string; name: string; pct: number }

export function ResourcesPage({
  state,
  dispatch,
  notify,
  today,
}: {
  state: State
  dispatch: (a: Action) => void
  notify: (message: string, undo?: State) => void
  today: string
}) {
  const { resources, subjects, items } = state
  const { get } = useSubjects()
  const [query, setQuery] = useState('')
  const [folder, setFolder] = useState<'all' | 'fav' | string>('all')
  const [sort, setSort] = useState<'recent' | 'title'>('recent')
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('student-os:res-view') === 'list' ? 'list' : 'grid'))
  const [dialog, setDialog] = useState<DialogState>({ open: false, resource: null, mode: 'link' })
  const [viewing, setViewing] = useState<Resource | null>(null)
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const [addMenu, setAddMenu] = useState(false)
  const [planning, setPlanning] = useState<Resource | null>(null)
  const [newFolder, setNewFolder] = useState('')
  const [showFolderForm, setShowFolderForm] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  // Latest resources, so a delayed file delete can see an undo that brought the resource back.
  const resourcesRef = useRef(resources)
  useEffect(() => {
    resourcesRef.current = resources
  }, [resources])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return resources
      .filter((r) => {
        if (r.archived) return false
        if (folder === 'fav' && !r.favorite) return false
        if (folder !== 'all' && folder !== 'fav' && r.subject !== folder) return false
        if (!q) return true
        return [r.title, r.description, r.topic, r.notes, r.url, r.fileName, ...r.tags].some((s) => s?.toLowerCase().includes(q))
      })
      .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : b.addedAt.localeCompare(a.addedAt)))
  }, [resources, query, folder, sort])

  const uploadFiles = async (files: FileList | File[] | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      if (f.size > MAX_FILE_BYTES) {
        notify(`${f.name} is too large. Limit is ${formatBytes(MAX_FILE_BYTES)}.`)
        continue
      }
      const uploadId = uid()
      setUploads((u) => [...u, { id: uploadId, name: f.name, pct: 0 }])
      try {
        const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader()
          reader.onprogress = (e) => {
            if (e.lengthComputable) {
              const pct = Math.round((e.loaded / e.total) * 80)
              setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, pct } : x)))
            }
          }
          reader.onload = () => resolve(reader.result as ArrayBuffer)
          reader.onerror = () => reject(reader.error)
          reader.readAsArrayBuffer(f)
        })
        const fileId = uid()
        const blob = new Blob([buffer], { type: f.type || 'application/octet-stream' })
        await putFile({ id: fileId, blob, name: f.name, type: f.type || 'application/octet-stream' })
        setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, pct: 100 } : x)))
        const type: ResourceType = typeFromFile(f)
        const resource: Resource = {
          id: uid(),
          title: f.name.replace(/\.[^.]+$/, ''),
          type,
          fileId,
          fileName: f.name,
          fileSize: f.size,
          mime: f.type,
          subject: folder !== 'all' && folder !== 'fav' ? folder : undefined,
          tags: [],
          addedAt: new Date().toISOString(),
          status: 'unread',
        }
        dispatch({ type: 'resource.save', resource })
        setTimeout(() => setUploads((u) => u.filter((x) => x.id !== uploadId)), 1200)
      } catch {
        notify(`Could not store ${f.name}`)
        setUploads((u) => u.filter((x) => x.id !== uploadId))
      }
    }
  }

  const openResource = (r: Resource) => {
    dispatch({ type: 'resource.update', id: r.id, patch: { lastOpenedAt: new Date().toISOString() } })
    if (r.fileId) setViewing(r)
    else if (r.url) window.open(r.url, '_blank', 'noopener,noreferrer')
    else setViewing(r)
  }

  const remove = (r: Resource) => {
    const snapshot = state
    dispatch({ type: 'resource.remove', ids: [r.id] })
    if (r.fileId) {
      const fileId = r.fileId
      // The toast offers Undo for 5 seconds. Delete the stored file after that,
      // unless Undo put the resource back.
      window.setTimeout(() => {
        if (!resourcesRef.current.some((x) => x.fileId === fileId)) void deleteFile(fileId)
      }, 5500)
    }
    notify(`Deleted "${r.title}"`, snapshot)
  }

  const addFolder = () => {
    const name = newFolder.trim()
    if (!name) return
    if (subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      notify('A subject or folder with this name already exists')
      return
    }
    const id = `f-${uid()}`
    dispatch({ type: 'subject.save', subject: { id, name, color: '#6b7280', icon: 'book' } })
    setNewFolder('')
    setShowFolderForm(false)
    setFolder(id)
    notify(`Created folder "${name}"`)
  }

  const openAdd = (mode: 'link' | 'file' | 'note') => {
    setAddMenu(false)
    if (mode === 'file') fileRef.current?.click()
    else setDialog({ open: true, resource: null, mode })
  }

  const usageCount = (r: Resource) => items.filter((i) => i.resourceIds?.includes(r.id)).length
  const folderName = folder === 'all' || folder === 'fav' ? null : get(folder).name

  return (
    <div
      className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        setDragging(false)
        void uploadFiles(e.dataTransfer.files)
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Resources</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">Links, PDFs, slides and notes. Attach one resource to many tasks without uploading it again.</p>
        </div>
        <div className="relative">
          <button type="button" className="app-btn app-btn-primary" onClick={() => setAddMenu((m) => !m)} aria-expanded={addMenu}>
            <Plus /> Add Resource
          </button>
          {addMenu && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setAddMenu(false)} />
              <div className="app-card absolute right-0 z-30 mt-1 w-48 overflow-hidden p-1 shadow-lg">
                {(
                  [
                    { mode: 'link', label: 'Add link' },
                    { mode: 'file', label: 'Upload file' },
                    { mode: 'note', label: 'Create note' },
                  ] as const
                ).map((o) => (
                  <button key={o.mode} type="button" onClick={() => openAdd(o.mode)} className="block w-full rounded-md px-3 py-2 text-left text-[13px] hover:bg-[#f7f8fa]">
                    {o.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.svg,.csv"
            onChange={(e) => {
              void uploadFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      </div>

      {/* Upload progress */}
      {uploads.length > 0 && (
        <div className="app-card mt-3 space-y-2 p-3">
          {uploads.map((u) => (
            <div key={u.id} className="text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="truncate">{u.name}</span>
                <span className="tabular-nums text-[#6b7280]">{u.pct}%</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#f1f2f4]">
                <div className="h-full rounded-full bg-[#111827] transition-[width]" style={{ width: `${u.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-5 lg:grid-cols-[180px_minmax(0,1fr)]">
        {/* Folders */}
        <aside className="min-w-0">
          <p className="mb-1.5 px-2 text-[11.5px] font-semibold tracking-wide text-[#6b7280] uppercase">Folders</p>
          <ul className="space-y-0.5">
            <li>
              <FolderButton active={folder === 'all'} onClick={() => setFolder('all')} label="All resources" count={resources.filter((r) => !r.archived).length} />
            </li>
            <li>
              <FolderButton active={folder === 'fav'} onClick={() => setFolder('fav')} label="Favourites" count={resources.filter((r) => r.favorite && !r.archived).length} icon={<Star className="size-3.5" />} />
            </li>
            {subjects.map((s) => {
              const count = resources.filter((r) => r.subject === s.id && !r.archived).length
              return (
                <li key={s.id}>
                  <FolderButton active={folder === s.id} onClick={() => setFolder(s.id)} label={s.name} count={count} />
                </li>
              )
            })}
          </ul>
          {showFolderForm ? (
            <div className="mt-2 flex gap-1.5 px-1">
              <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addFolder()} placeholder="Folder name" className="app-input h-8 min-w-0 flex-1 text-[12.5px]" autoFocus />
              <button type="button" className="app-btn app-btn-primary h-8 px-2.5" onClick={addFolder}>
                Add
              </button>
            </div>
          ) : (
            <button type="button" className="mt-2 flex items-center gap-1.5 px-2 py-1 text-[12.5px] text-[#6b7280] hover:text-[#111827]" onClick={() => setShowFolderForm(true)}>
              <FolderPlus className="size-3.5" /> New folder
            </button>
          )}
        </aside>

        {/* List */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-[#9ca3af]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search resources…" className="app-input h-9 pl-8" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="app-input h-9 w-auto" aria-label="Sort resources">
              <option value="recent">Recently added</option>
              <option value="title">Title A–Z</option>
            </select>
            <div className="flex overflow-hidden rounded-lg border border-[#e5e7eb]">
              <button type="button" aria-label="Grid view" onClick={() => { setView('grid'); localStorage.setItem('student-os:res-view', 'grid') }} className={cx('grid size-9 place-items-center', view === 'grid' && 'bg-[#f1f2f4]')}>
                <Grid2x2 className="size-4" />
              </button>
              <button type="button" aria-label="List view" onClick={() => { setView('list'); localStorage.setItem('student-os:res-view', 'list') }} className={cx('grid size-9 place-items-center', view === 'list' && 'bg-[#f1f2f4]')}>
                <List className="size-4" />
              </button>
            </div>
          </div>
          {folderName && <p className="mt-2 text-[12px] text-[#6b7280]">Folder: {folderName}</p>}

          {filtered.length === 0 ? (
            <div className="app-card mt-4 flex flex-col items-center gap-2 px-6 py-14 text-center">
              <FileText className="size-6 text-[#9ca3af]" />
              <p className="text-[14.5px] font-medium">{resources.length ? 'No resources in this view' : 'Your library is empty'}</p>
              <p className="max-w-md text-[12.5px] text-[#6b7280]">
                {resources.length ? 'Try another folder or clear the search.' : 'Add a website link, upload a PDF or PowerPoint, or write a note. You can drop files anywhere on this page.'}
              </p>
              {!resources.length && (
                <button type="button" className="app-btn app-btn-primary mt-2" onClick={() => openAdd('link')}>
                  <Plus /> Add Resource
                </button>
              )}
            </div>
          ) : view === 'grid' ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((r) => (
                <article key={r.id} className="app-card flex min-w-0 flex-col p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-md border border-[#e5e7eb] bg-[#fafbfc]">
                      {r.url ? <img src={faviconFor(r.url)} alt="" className="size-4 rounded-sm" onError={(e) => (e.currentTarget.style.display = 'none')} /> : <FileText className="size-4 text-[#6b7280]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => openResource(r)} className="block w-full truncate text-left text-[13.5px] font-medium hover:underline" title={r.title}>
                        {r.title}
                      </button>
                      <p className="truncate text-[11.5px] text-[#6b7280]">
                        {resourceTypeLabels[r.type]} · {r.url ? hostOf(r.url) : r.fileName ? formatBytes(r.fileSize) : formatDateAdded(r.addedAt)}
                      </p>
                    </div>
                    {r.favorite && <Star className="size-3.5 shrink-0 fill-[#f59e0b] text-[#f59e0b]" />}
                  </div>
                  {r.description && <p className="mt-2 line-clamp-2 text-[12px] text-[#6b7280]">{r.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {r.subject && <span className="app-chip">{get(r.subject).name}</span>}
                    {r.pageRange && <span className="app-chip">{r.pageRange}</span>}
                    {r.revisionDate && <span className="app-chip">Revise {r.revisionDate}</span>}
                    {r.tags.slice(0, 2).map((t) => (
                      <span key={t} className="app-chip">
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-0.5 border-t border-[#e5e7eb] pt-2 text-[11px] text-[#6b7280]">
                    <span className="mr-auto">
                      {usageCount(r)} {usageCount(r) === 1 ? 'task' : 'tasks'} · {formatDateAdded(r.addedAt)}
                    </span>
                    <IconBtn label="Open" onClick={() => openResource(r)}>{r.url ? <ExternalLink /> : <FileText />}</IconBtn>
                    {(r.type === 'pdf' || r.type === 'ppt' || r.type === 'doc') && r.fileId && (
                      <button type="button" onClick={() => setPlanning(r)} className="rounded px-1.5 py-1 text-[11.5px] hover:bg-[#f7f8fa] hover:text-[#111827]">
                        Make tasks
                      </button>
                    )}
                    <IconBtn label="Edit" onClick={() => setDialog({ open: true, resource: r, mode: 'link' })}><Pencil /></IconBtn>
                    <IconBtn label="Favourite" onClick={() => dispatch({ type: 'resource.update', id: r.id, patch: { favorite: !r.favorite } })}><Star className={r.favorite ? 'fill-[#f59e0b] text-[#f59e0b]' : ''} /></IconBtn>
                    <IconBtn label="Delete" danger onClick={() => remove(r)}><Trash2 /></IconBtn>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <ul className="app-card mt-4 divide-y divide-[#e5e7eb]">
              {filtered.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md border border-[#e5e7eb] bg-[#fafbfc]">
                    {r.url ? <img src={faviconFor(r.url)} alt="" className="size-4 rounded-sm" /> : <FileText className="size-4 text-[#6b7280]" />}
                  </span>
                  <button type="button" onClick={() => openResource(r)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-[13.5px] font-medium hover:underline">{r.title}</p>
                    <p className="truncate text-[11.5px] text-[#6b7280]">
                      {resourceTypeLabels[r.type]}
                      {r.subject ? ` · ${get(r.subject).name}` : ''} · {formatDateAdded(r.addedAt)} · {usageCount(r)} tasks
                    </p>
                  </button>
                  {r.favorite && <Star className="size-3.5 fill-[#f59e0b] text-[#f59e0b]" />}
                  <IconBtn label="Edit" onClick={() => setDialog({ open: true, resource: r, mode: 'link' })}><Pencil /></IconBtn>
                  <IconBtn label="Delete" danger onClick={() => remove(r)}><Trash2 /></IconBtn>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-xl border-2 border-dashed border-[#111827] bg-white/90 text-[14px] font-medium">
          <span className="flex items-center gap-2">
            <Upload className="size-4" /> Drop files to upload
          </span>
        </div>
      )}

      <ResourceDialog
        open={dialog.open}
        resource={dialog.resource}
        initialMode={dialog.mode}
        onClose={() => setDialog((d) => ({ ...d, open: false, resource: null }))}
        onSave={(r) => {
          dispatch({ type: 'resource.save', resource: r })
          notify(`Saved "${r.title}"`)
        }}
      />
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
      {planning && (
        <PlanPagesDialog
          resource={planning}
          subjects={subjects}
          today={today}
          onClose={() => setPlanning(null)}
          onCreate={(tasks) => {
            dispatch({ type: 'add', items: tasks })
            notify(`Added ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} from "${planning.title}"`)
            setPlanning(null)
          }}
        />
      )}
    </div>
  )
}

function IconBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={cx('rounded p-1.5 hover:bg-[#f7f8fa]', danger ? 'hover:text-[#b91c1c]' : 'hover:text-[#111827]')}>
      <span className="[&_svg]:size-3.5">{children}</span>
    </button>
  )
}

function FolderButton({ active, onClick, label, count, icon }: { active: boolean; onClick: () => void; label: string; count: number; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px]', active ? 'bg-[#f1f2f4] font-medium text-[#111827]' : 'text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]')}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-[11px] tabular-nums text-[#9ca3af]">{count}</span>
    </button>
  )
}

function PlanPagesDialog({
  resource,
  subjects,
  today,
  onClose,
  onCreate,
}: {
  resource: Resource
  subjects: State['subjects']
  today: string
  onClose: () => void
  onCreate: (tasks: State['items']) => void
}) {
  const [ranges, setRanges] = useState('1-20, 21-40, 41-60')
  const [startDate, setStartDate] = useState(isISODate(today) ? today : todayISO())
  const [subject, setSubject] = useState(resource.subject ?? (subjects.some((s) => s.id === 'academics') ? 'academics' : (subjects[0]?.id ?? '')))
  const [minutes, setMinutes] = useState(60)
  const [error, setError] = useState('')

  const create = () => {
    const parts = ranges.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
    if (parts.length === 0) {
      setError('Enter at least one page or slide range, for example 1-20, 21-40.')
      return
    }
    const base = /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : today
    const tasks: State['items'] = parts.map((range, i) => ({
      id: uid(),
      kind: 'session',
      subject,
      title: `Study ${resource.title}${/^\d+\s*[-–]\s*\d+$/.test(range) ? ` (${range.includes('-') ? `pp. ${range}` : `slide ${range}`})` : ` (${range})`}`,
      minutes: Math.max(5, minutes || 60),
      date: addDays(base, i),
      order: 0,
      priority: 'medium',
      resourceIds: [resource.id],
    }))
    onCreate(tasks)
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Create tasks from this document"
      description={resource.title}
      width={460}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className="ml-auto">
            Cancel
          </Button>
          <Button onClick={create}>Create tasks</Button>
        </>
      }
    >
      <div className="space-y-3.5 pb-4">
        <Field label="Page or slide ranges" hint="One per day, comma separated">
          <Input data-autofocus value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="1-20, 21-40, 41-60" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Minutes per task">
            <Input type="number" min={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Category">
          <select className="app-input h-10" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
        <p className="text-[12px] text-[#6b7280]">Each task points at the same original file, so the document is stored once.</p>
      </div>
    </Dialog>
  )
}
