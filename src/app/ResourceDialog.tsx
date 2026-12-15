import { FileUp, Link2, LoaderCircle, Sparkles, StickyNote, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, FieldGroup, Input, Segmented } from '../components/Field'
import { resourceTypeLabels, type Resource, type ResourceType } from '../data'
import { todayISO } from '../lib/dates'
import { putFile } from '../lib/files'
import { uid } from '../lib/format'
import { fetchMetadata, formatBytes, MAX_FILE_BYTES, normalizeUrl, tagsFromInput, typeFromFile } from '../lib/resources'
import { useSubjects } from '../lib/subjects'

type Mode = 'link' | 'file' | 'note'

export function ResourceDialog({
  open,
  resource,
  initialMode = 'link',
  onClose,
  onSave,
}: {
  open: boolean
  resource: Resource | null
  initialMode?: Mode
  onClose: () => void
  onSave: (resource: Resource) => void
}) {
  const { list } = useSubjects()
  const [mode, setMode] = useState<Mode>('link')
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<ResourceType>('link')
  const [subject, setSubject] = useState('')
  const [semester, setSemester] = useState('')
  const [topic, setTopic] = useState('')
  const [tags, setTags] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<Resource['status']>('unread')
  const [favorite, setFavorite] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [revisionDate, setRevisionDate] = useState('')
  const [pageRange, setPageRange] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [existingFileId, setExistingFileId] = useState<string | undefined>()
  const [existingFileName, setExistingFileName] = useState<string | undefined>()
  const [existingFileSize, setExistingFileSize] = useState<number | undefined>()
  const [existingMime, setExistingMime] = useState<string | undefined>()
  const [busy, setBusy] = useState<'' | 'fetch' | 'save'>('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setError('')
    setBusy('')
    setFile(null)
    setDragging(false)
    if (resource) {
      setMode(resource.fileId ? 'file' : resource.url ? 'link' : 'note')
      setUrl(resource.url ?? '')
      setTitle(resource.title)
      setDescription(resource.description ?? '')
      setType(resource.type)
      setSubject(resource.subject ?? '')
      setSemester(resource.semester ?? '')
      setTopic(resource.topic ?? '')
      setTags(resource.tags.join(', '))
      setNotes(resource.notes ?? '')
      setStatus(resource.status)
      setFavorite(!!resource.favorite)
      setPinned(!!resource.pinned)
      setRevisionDate(resource.revisionDate ?? '')
      setPageRange(resource.pageRange ?? '')
      setExistingFileId(resource.fileId)
      setExistingFileName(resource.fileName)
      setExistingFileSize(resource.fileSize)
      setExistingMime(resource.mime)
    } else {
      setMode(initialMode)
      setType(initialMode === 'link' ? 'link' : initialMode === 'file' ? 'pdf' : 'note')
      setUrl('')
      setTitle('')
      setDescription('')
      setSubject('')
      setSemester('')
      setTopic('')
      setTags('')
      setNotes('')
      setStatus('unread')
      setFavorite(false)
      setPinned(false)
      setRevisionDate('')
      setPageRange('')
      setExistingFileId(undefined)
      setExistingFileName(undefined)
      setExistingFileSize(undefined)
      setExistingMime(undefined)
    }
  }, [open, resource, initialMode])

  const pickFile = (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_FILE_BYTES) {
      setError(`File is too large. The limit is ${formatBytes(MAX_FILE_BYTES)}.`)
      return
    }
    setError('')
    setFile(f)
    setType(typeFromFile(f))
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ''))
  }

  const fetchDetails = async () => {
    const normalized = normalizeUrl(url)
    if (!normalized) {
      setError('Enter a valid website address, for example leetcode.com or https://example.com')
      return
    }
    setError('')
    setBusy('fetch')
    try {
      const meta = await fetchMetadata(normalized)
      setUrl(meta.url)
      setTitle(meta.title || title)
      if (meta.description) setDescription(meta.description)
      if (meta.type) setType(meta.type)
      if (!meta.reachable) setError('The site did not answer, so details may be incomplete. You can edit them by hand.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch details. You can enter them by hand.')
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    setError('')
    let finalUrl: string | undefined
    if (mode === 'link') {
      if (!url.trim()) {
        setError('Add a website address first.')
        return
      }
      const normalized = normalizeUrl(url)
      if (!normalized) {
        setError('Enter a valid website address.')
        return
      }
      finalUrl = normalized
    }
    if (mode === 'file' && !file && !existingFileId) {
      setError('Choose a file to upload.')
      return
    }
    setBusy('save')
    try {
      let fileId = existingFileId
      let fileName = existingFileName
      let fileSize = existingFileSize
      let mime = existingMime
      if (mode === 'file' && file) {
        if (file.size > MAX_FILE_BYTES) throw new Error(`File is too large. The limit is ${formatBytes(MAX_FILE_BYTES)}.`)
        fileId = uid()
        await putFile({ id: fileId, blob: file, name: file.name, type: file.type || 'application/octet-stream' })
        fileName = file.name
        fileSize = file.size
        mime = file.type
      }
      const now = new Date().toISOString()
      const saved: Resource = {
        id: resource?.id ?? uid(),
        title: title.trim() || (mode === 'link' ? new URL(finalUrl!).hostname : fileName ?? 'Untitled resource'),
        description: description.trim() || undefined,
        type: mode === 'note' ? 'note' : type,
        url: mode === 'link' ? finalUrl : undefined,
        fileId: mode === 'file' ? fileId : undefined,
        fileName: mode === 'file' ? fileName : undefined,
        fileSize: mode === 'file' ? fileSize : undefined,
        mime: mode === 'file' ? mime : undefined,
        subject: subject || undefined,
        semester: semester.trim() || undefined,
        topic: topic.trim() || undefined,
        tags: tagsFromInput(tags),
        addedAt: resource?.addedAt ?? now,
        lastOpenedAt: resource?.lastOpenedAt,
        favorite,
        pinned,
        status,
        notes: notes.trim() || undefined,
        revisionDate: revisionDate || undefined,
        pageRange: pageRange.trim() || undefined,
        archived: resource?.archived,
      }
      onSave(saved)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this resource.')
    } finally {
      setBusy('')
    }
  }

  const fileTypes: ResourceType[] = ['pdf', 'ppt', 'doc', 'image', 'other']
  const linkTypes: ResourceType[] = ['link', 'video', 'problem', 'repo', 'course', 'folder', 'other']

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={resource ? 'Edit resource' : 'Add resource'}
      description={resource ? undefined : 'Save a link, upload a document or write a note.'}
      width={580}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className="ml-auto">
            Cancel
          </Button>
          <Button onClick={save} loading={busy === 'save'}>
            {resource ? 'Save changes' : 'Add to library'}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-4">
        {!resource && (
          <FieldGroup label="Kind">
            <Segmented
              name="Resource kind"
              value={mode}
              options={['link', 'file', 'note'] as Mode[]}
              onChange={(m) => {
                setMode(m)
                setError('')
                if (m === 'link') setType('link')
                if (m === 'file') setType('pdf')
                if (m === 'note') setType('note')
              }}
              format={(m) => (
                <>
                  {m === 'link' ? <Link2 /> : m === 'file' ? <FileUp /> : <StickyNote />}
                  {m === 'link' ? 'Website link' : m === 'file' ? 'Upload file' : 'Personal note'}
                </>
              )}
            />
          </FieldGroup>
        )}

        {mode === 'link' && (
          <Field label="Website address" hint="Any valid URL">
            <div className="flex gap-2">
              <Input data-autofocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://leetcode.com/problems/two-sum" />
              <Button variant="secondary" onClick={fetchDetails} loading={busy === 'fetch'} className="h-10 shrink-0">
                <Sparkles />
                Fetch details
              </Button>
            </div>
          </Field>
        )}

        {mode === 'file' && (
          <div>
            <span className="app-label">
              <span className="text-[var(--app-muted)]">File</span>
            </span>
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInput.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInput.current?.click()
              }}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                pickFile(e.dataTransfer.files[0])
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
                dragging ? 'border-[#111827] bg-[#f1f2f4]' : 'border-[#d1d5db] bg-[#f7f8fa] hover:bg-[#f1f2f4]'
              }`}
            >
              <FileUp className="size-5 text-[#111827]" />
              <span className="text-[14px] font-medium text-ink">{file ? file.name : existingFileName ? existingFileName : 'Drop a file here or click to choose'}</span>
              <span className="text-[12.5px] text-ink-soft">
                {file ? formatBytes(file.size) : existingFileSize ? `${formatBytes(existingFileSize)} uploaded` : 'PDF, PPT/PPTX, DOC/DOCX, TXT, Markdown, images · up to 40 MB'}
              </span>
              <input
                ref={fileInput}
                type="file"
                className="hidden"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.svg,.csv"
                onChange={(e) => {
                  pickFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          </div>
        )}

        <Field label="Title" hint="Required">
          <Input data-autofocus={mode !== 'link'} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={mode === 'note' ? 'e.g. DBMS normalization summary' : 'e.g. DBMS Module 3 notes'} />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <select className="app-input h-10" value={type} onChange={(e) => setType(e.target.value as ResourceType)}>
              {(mode === 'file' ? fileTypes : mode === 'note' ? (['note', 'code', 'assignment'] as ResourceType[]) : linkTypes).map((t) => (
                <option key={t} value={t}>
                  {resourceTypeLabels[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject" hint="Optional">
            <select className="app-input h-10" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">No subject</option>
              {list.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Semester" hint="Optional">
            <Input value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="e.g. 5" />
          </Field>
          <Field label="Module or topic" hint="Optional">
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Normalization" />
          </Field>
        </div>

        {mode === 'file' && (
          <Field label="Page or slide range" hint="Optional">
            <Input value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="e.g. 1-20" />
          </Field>
        )}

        <Field label="Description" hint="Optional">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this resource about?" />
        </Field>

        {mode === 'note' && (
          <Field label="Note">
            <textarea className="app-input min-h-28" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Write the note here…" />
          </Field>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tags" hint="Comma separated">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="dbms, exam, unit-3" />
          </Field>
          <Field label="Revision date" hint="Optional">
            <Input type="date" value={revisionDate} onChange={(e) => setRevisionDate(e.target.value)} min={todayISO()} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Learning status">
            <select className="app-input h-10" value={status} onChange={(e) => setStatus(e.target.value as Resource['status'])}>
              <option value="unread">Not started</option>
              <option value="learning">Learning</option>
              <option value="done">Completed</option>
            </select>
          </Field>
          <FieldGroup label="Options">
            <div className="flex h-10 items-center gap-4 text-[13px]">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} /> Favourite
              </label>
            </div>
          </FieldGroup>
        </div>

        {mode !== 'note' && (
          <Field label="Personal notes" hint="Optional">
            <textarea className="app-input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key points, doubts, page numbers…" />
          </Field>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">
            <X className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {busy === 'save' && (
          <p className="flex items-center gap-1.5 text-[12.5px] text-ink-soft">
            <LoaderCircle className="size-3.5 animate-spin" /> Saving…
          </p>
        )}
      </div>
    </Dialog>
  )
}
