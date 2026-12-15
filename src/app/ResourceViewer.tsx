import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { Resource } from '../data'
import { getFile, readAsDataURL } from '../lib/files'
import { cx } from '../lib/cx'
import { hostOf, typeFromFile } from '../lib/resources'

/** Document and link viewer. PDFs and images preview in the browser; Word,
 * PowerPoint and other files offer download and open in another app. */
export function ResourceViewer({
  resource,
  onClose,
  onUpdate,
}: {
  resource: Resource
  onClose: () => void
  onUpdate?: (id: string, patch: Partial<Resource>) => void
}) {
  const [src, setSrc] = useState('')
  const [kind, setKind] = useState<'pdf' | 'image' | 'text' | 'other'>('other')
  const [text, setText] = useState('')
  const [missing, setMissing] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const startPage = resource.progressPage ?? (Number.parseInt(resource.pageRange ?? '1', 10) || 1)
  const [page, setPage] = useState(Math.max(1, startPage))
  const [zoom, setZoom] = useState(100)
  const [notes, setNotes] = useState(resource.notes ?? '')
  const [savedNote, setSavedNote] = useState(false)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Load the stored file only when the file changes. Toggling fullscreen or
  // changing pages must not reload the document.
  useEffect(() => {
    let alive = true
    let objectUrl = ''
    setSrc('')
    setText('')
    setMissing(false)
    if (!resource.fileId) return
    const fileId = resource.fileId
    getFile(fileId).then(async (stored) => {
      if (!alive) return
      if (!stored) {
        setMissing(true)
        return
      }
      const t = typeFromFile({ name: stored.name, type: stored.type })
      if (t === 'pdf' || t === 'image' || stored.type.startsWith('image/')) {
        objectUrl = URL.createObjectURL(stored.blob)
        setKind(t === 'pdf' ? 'pdf' : 'image')
        setSrc(objectUrl)
      } else if (/^(text\/|application\/(json|xml))/.test(stored.type) || /\.(txt|md|csv)$/i.test(stored.name)) {
        try {
          const data = await readAsDataURL(stored.blob)
          const bytes = Uint8Array.from(atob(data.split(',')[1] ?? ''), (c) => c.charCodeAt(0))
          if (!alive) return
          setKind('text')
          setText(new TextDecoder().decode(bytes).slice(0, 200_000))
        } catch {
          setMissing(true)
        }
      } else {
        setKind('other')
      }
    })
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [resource.fileId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (fullscreen) setFullscreen(false)
      else closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  const goPage = (next: number) => {
    const p = Math.max(1, next)
    setPage(p)
    onUpdate?.(resource.id, { progressPage: p, lastOpenedAt: new Date().toISOString() })
  }

  const saveNotes = () => {
    onUpdate?.(resource.id, { notes: notes.trim() || undefined })
    setSavedNote(true)
    setTimeout(() => setSavedNote(false), 1500)
  }

  const close = () => closeRef.current()

  const isFile = !!resource.fileId
  const isLink = !!resource.url
  const pdfSrc = kind === 'pdf' && src ? `${src}#page=${page}&zoom=${zoom}` : ''

  const download = async () => {
    if (!resource.fileId) return
    const stored = await getFile(resource.fileId)
    if (!stored) return
    const url = URL.createObjectURL(stored.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = stored.name || resource.fileName || resource.title
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
  }

  return (
    <div className={cx('no-print fixed inset-0 z-50 flex flex-col bg-black/40', fullscreen ? 'p-0' : 'sm:p-6')} role="dialog" aria-modal="true" aria-label={resource.title}>
      <div className={cx('mx-auto flex min-h-0 w-full flex-1 flex-col bg-white', fullscreen ? 'max-w-none rounded-none' : 'max-w-5xl rounded-none shadow-xl sm:rounded-xl')}>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e5e7eb] px-3 py-2 sm:gap-2 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{resource.title}</p>
            <p className="truncate text-[11.5px] text-[#6b7280]">
              {isFile ? resource.fileName : hostOf(resource.url)}
              {resource.pageRange ? ` · range ${resource.pageRange}` : ''}
              {kind === 'pdf' ? ` · page ${page}` : ''}
            </p>
          </div>
          {kind === 'pdf' && (
            <div className="flex items-center gap-1">
              <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => goPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
                <ChevronLeft />
              </button>
              <span className="min-w-10 text-center text-[12px] tabular-nums text-[#6b7280]">{page}</span>
              <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => goPage(page + 1)} aria-label="Next page">
                <ChevronRight />
              </button>
            </div>
          )}
          {kind !== 'other' && (
            <div className="flex items-center gap-1">
              <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="Zoom out">
                −
              </button>
              <span className="min-w-11 text-center text-[12px] tabular-nums text-[#6b7280]">{zoom}%</span>
              <button type="button" className="app-btn app-btn-secondary h-8 px-2" onClick={() => setZoom((z) => Math.min(200, z + 25))} aria-label="Zoom in">
                +
              </button>
            </div>
          )}
          {isLink && (
            <a href={resource.url} target="_blank" rel="noopener noreferrer" className="app-btn app-btn-secondary h-8">
              <ExternalLink /> Open
            </a>
          )}
          {isFile && (
            <button type="button" onClick={download} className="app-btn app-btn-secondary h-8">
              <Download /> Download
            </button>
          )}
          <button type="button" onClick={() => setFullscreen((f) => !f)} className="app-btn app-btn-secondary h-8 px-2.5" title={fullscreen ? 'Leave fullscreen' : 'Fullscreen reading mode'} aria-label={fullscreen ? 'Leave fullscreen' : 'Fullscreen'}>
            {fullscreen ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button type="button" onClick={close} aria-label="Close viewer" className="rounded-md p-2 text-[#6b7280] hover:bg-[#f7f8fa] hover:text-[#111827]">
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto bg-[#f7f8fa]">
          {!isFile && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="max-w-md text-[13.5px] text-[#6b7280]">{isLink ? 'This is an external link. Open it in a new tab to read it next to your planner.' : resource.notes || resource.description || 'No content yet.'}</p>
              {isLink && (
                <a href={resource.url} target="_blank" rel="noopener noreferrer" className="app-btn app-btn-primary">
                  <ExternalLink /> Open link in a new tab
                </a>
              )}
            </div>
          )}
          {isFile && missing && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="max-w-md text-[13.5px] text-[#6b7280]">This file is not stored on this device. Uploads stay in the browser that added them.</p>
              <button type="button" onClick={close} className="app-btn app-btn-secondary">Close</button>
            </div>
          )}
          {isFile && !missing && kind === 'pdf' && pdfSrc && <iframe key={`${page}-${zoom}`} title={resource.title} src={pdfSrc} className="h-full min-h-[70dvh] w-full border-0" />}
          {isFile && !missing && kind === 'image' && src && (
            <div className="flex min-h-full items-start justify-center p-4">
              <img src={src} alt={resource.title} style={{ width: `${zoom}%`, maxWidth: 'none' }} className="h-auto rounded-md bg-white" />
            </div>
          )}
          {isFile && !missing && kind === 'text' && (
            <pre className="m-4 overflow-auto rounded-lg border border-[#e5e7eb] bg-white p-4 text-[13px] whitespace-pre-wrap">{text}</pre>
          )}
          {isFile && !missing && kind === 'other' && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="max-w-md text-[13.5px] text-[#6b7280]">
                {resource.fileName?.split('.').pop()?.toUpperCase()} files cannot be previewed in the browser. Download the original and open it in PowerPoint, Word or another app.
              </p>
              <button type="button" onClick={download} className="app-btn app-btn-primary">
                <Download /> Download original
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-[#e5e7eb] bg-white px-3 py-2.5 sm:px-4">
          <div className="flex items-start gap-2">
            <textarea
              value={notes}
              onChange={(e) => { setNotes(e.target.value); setSavedNote(false) }}
              placeholder="Personal notes for this document…"
              className="min-h-14 flex-1 resize-y rounded-lg border border-[#e5e7eb] bg-white p-2 text-[13px] outline-none focus:border-[#111827]"
            />
            <button type="button" onClick={saveNotes} className="app-btn app-btn-secondary h-8 shrink-0">
              {savedNote ? 'Saved' : 'Save notes'}
            </button>
          </div>
          {resource.pageRange && kind === 'pdf' && (
            <p className="mt-1.5 text-[11.5px] text-[#6b7280]">{resource.progressPage ? `Reading progress: page ${resource.progressPage}` : 'Reading not started'}</p>
          )}
        </div>
      </div>
    </div>
  )
}
