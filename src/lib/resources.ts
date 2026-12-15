import type { ResourceType } from '../data'

export const MAX_FILE_BYTES = 40 * 1024 * 1024

export function formatBytes(n?: number): string {
  if (!n) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export function normalizeUrl(raw: string): string | null {
  const s = raw.trim()
  if (!s) return null
  try {
    const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`
    const u = new URL(withProto)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname.includes('.')) return null
    return u.href
  } catch {
    return null
  }
}

export function hostOf(url?: string): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function faviconFor(url?: string): string | undefined {
  const host = hostOf(url)
  return host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : undefined
}

export function typeFromFile(file: { name: string; type: string }): ResourceType {
  const name = file.name.toLowerCase()
  const ext = name.split('.').pop() ?? ''
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf'
  if (ext === 'ppt' || ext === 'pptx' || file.type.includes('presentation')) return 'ppt'
  if (ext === 'doc' || ext === 'docx' || file.type.includes('word')) return 'doc'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext) || file.type.startsWith('image/')) return 'image'
  if (['txt', 'md', 'csv', 'rtf'].includes(ext) || file.type.startsWith('text/')) return 'doc'
  return 'other'
}

export async function fetchMetadata(url: string): Promise<{
  url: string
  title: string
  description?: string
  favicon?: string
  type: ResourceType
  reachable: boolean
}> {
  const res = await fetch(`/api/metadata?url=${encodeURIComponent(url)}`)
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `Could not read the link (${res.status})`)
  }
  return (await res.json()) as { url: string; title: string; description?: string; favicon?: string; type: ResourceType; reachable: boolean }
}

export function tagsFromInput(input: string): string[] {
  return [...new Set(input.split(',').map((t) => t.trim()).filter(Boolean))]
}

export function formatDateAdded(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
