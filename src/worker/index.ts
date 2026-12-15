import { Hono } from 'hono'

// The Worker in front of the static app. Planner data lives in the browser
// (localStorage + IndexedDB). The Worker adds a small metadata proxy so the
// browser can fetch a link's title, description and favicon safely without
// CORS problems. Unknown /api paths are a JSON 404; everything else falls
// through to the built assets.
type Env = {
  ASSETS: Fetcher
}

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true }))
app.all('/api/health', (c) => c.json({ error: 'Method not allowed' }, 405, { Allow: 'GET' }))

const blockedHost = (host: string) => {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata.google.internal') return true
  if (h === '::1' || h === '0:0:0:0:0:0:0:1') return true
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^0\./.test(h)) return true
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true
  return false
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim()
}

function metaTag(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i')
    const tag = html.match(re)?.[0]
    if (!tag) continue
    const content = tag.match(/content=["']([^"']*)["']/i)?.[1]
    if (content) return decodeEntities(content)
  }
  return undefined
}

// Suggest a category from the host and URL. The user can always change it.
function suggestType(url: URL): string {
  const host = url.hostname.replace(/^www\./, '')
  const path = url.pathname.toLowerCase()
  if (host === 'github.com') return 'repo'
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'vimeo.com') return 'video'
  if (/\.(pdf)(\?|$)/.test(path)) return 'pdf'
  if (/\.(pptx?)(\?|$)/.test(path)) return 'ppt'
  if (/\.(docx?)(\?|$)/.test(path)) return 'doc'
  if (host.includes('drive.google.com') || host.includes('docs.google.com')) return 'folder'
  if (['leetcode.com', 'hackerrank.com', 'codechef.com', 'codeforces.com', 'geeksforgeeks.org', 'atcoder.jp'].includes(host)) return 'problem'
  if (['coursera.org', 'udemy.com', 'edx.org', 'nptel.ac.in', 'swayam.gov.in'].includes(host)) return 'course'
  return 'link'
}

app.get('/api/metadata', async (c) => {
  const raw = c.req.query('url')
  if (!raw) return c.json({ error: 'Missing url' }, 400)
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return c.json({ error: 'Invalid URL' }, 400)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return c.json({ error: 'Only http and https URLs are allowed' }, 400)
  if (blockedHost(url.hostname)) return c.json({ error: 'This host is not allowed' }, 400)

  let title: string | undefined
  let description: string | undefined
  let favicon: string | undefined
  let reachable = false
  try {
    const res = await fetch(url.href, {
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; DailyDone/1.0; +https://study-planner.freebuff.site)', accept: 'text/html,application/xhtml+xml' },
    })
    if (res.ok && !blockedHost(new URL(res.url || url.href).hostname)) {
      const ct = res.headers.get('content-type') ?? ''
      if (ct.includes('html')) {
        reachable = true
        const html = (await res.text()).slice(0, 200_000)
        title = (metaTag(html, ['og:title', 'twitter:title']) ?? decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '')) || undefined
        description = metaTag(html, ['og:description', 'description', 'twitter:description'])
        const icon = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/i)?.[0]
        const href = icon?.match(/href=["']([^"']+)["']/i)?.[1]
        if (href) {
          try {
            favicon = new URL(href, res.url || url.href).href
          } catch {
            // Ignore a broken icon URL.
          }
        }
      }
    }
  } catch {
    // The site refused or timed out; the user can still save the link.
  }
  return c.json({
    url: url.href,
    title: title || url.hostname.replace(/^www\./, ''),
    description,
    favicon: favicon ?? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=64`,
    type: suggestType(url),
    reachable,
  })
})

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
