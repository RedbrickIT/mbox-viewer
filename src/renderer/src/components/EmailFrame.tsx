import { useEffect, useMemo, useRef, useState } from 'react'

export const REMOTE_RE = /(?:src|background|srcset)\s*=\s*["']?\s*(?:https?:)?\/\/|url\(\s*["']?\s*(?:https?:)?\/\//i

export function replaceCids(html: string, images: Record<string, string>): string {
  return html.replace(/cid:([^"'\s)>]+)/gi, (m, cid: string) => images[cid] ?? images[decodeURIComponent(cid)] ?? m)
}

function buildDoc(html: string, allowRemote: boolean): string {
  const remote = allowRemote ? ' https: http:' : ''
  const csp = `default-src 'none'; img-src data: blob:${remote}; style-src 'unsafe-inline'${remote}; font-src data:${remote}; media-src data: blob:`
  // Prepended so it lands in <head> however the email's own markup is structured.
  return `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>
html { color-scheme: light; }
html, body { height: auto !important; min-height: 0 !important; }
body { margin: 0; padding: 24px 28px; font: 14px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #1f1f23; background: #fff; overflow-wrap: anywhere; }
img { max-width: 100%; height: auto; }
table { max-width: 100%; }
pre { white-space: pre-wrap; }
blockquote[type=cite], .gmail_quote { border-left: 2px solid #d4d4d8; margin-left: 0; padding-left: 12px; color: #52525b; }
a { color: #4f46e5; }
</style>${html}`
}

/** Renders untrusted email HTML in a sandboxed, script-less iframe that grows to fit its content. */
export function EmailFrame({ html, allowRemote }: { html: string; allowRemote: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(200)
  const doc = useMemo(() => buildDoc(html, allowRemote), [html, allowRemote])

  useEffect(() => {
    const frame = ref.current
    if (!frame) return
    let observer: ResizeObserver | null = null
    const measure = () => {
      const d = frame.contentDocument
      if (!d?.documentElement) return
      // The body's own box, not scrollHeight, which never drops below the frame's current height.
      const body = d.body
      if (!body) return
      let h = body.getBoundingClientRect().height
      for (const el of Array.from(body.children)) h = Math.max(h, el.getBoundingClientRect().bottom)
      setHeight(Math.min(Math.ceil(h) + 2, 200_000))
    }
    const onLoad = () => {
      measure()
      const d = frame.contentDocument
      observer?.disconnect()
      if (d?.body) {
        observer = new ResizeObserver(measure)
        observer.observe(d.body)
        d.querySelectorAll('img').forEach((img) => img.addEventListener('load', measure, { once: true }))
      }
    }
    frame.addEventListener('load', onLoad)
    return () => {
      frame.removeEventListener('load', onLoad)
      observer?.disconnect()
    }
  }, [doc])

  return (
    <iframe
      ref={ref}
      title="Message"
      srcDoc={doc}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      className="block w-full border-0 bg-white"
      style={{ height }}
    />
  )
}

const URL_RE = /(https?:\/\/[^\s<>"')\]]+|mailto:[^\s<>"')\]]+)/g

export function PlainText({ text }: { text: string }) {
  const blocks = useMemo(() => {
    const lines = text.replace(/\r\n/g, '\n').split('\n')
    const out: { quoted: boolean; text: string }[] = []
    for (const line of lines) {
      const quoted = /^\s*>/.test(line)
      const last = out[out.length - 1]
      const clean = quoted ? line.replace(/^\s*>\s?/, '') : line
      if (last && last.quoted === quoted) last.text += '\n' + clean
      else out.push({ quoted, text: clean })
    }
    return out
  }, [text])

  return (
    <div className="selectable px-1 text-[14px] leading-relaxed break-words whitespace-pre-wrap">
      {blocks.map((b, i) =>
        b.quoted ? (
          <div key={i} className="my-1 border-l-2 pl-3 text-muted-foreground">
            {linkify(b.text)}
          </div>
        ) : (
          <div key={i}>{linkify(b.text)}</div>
        )
      )}
    </div>
  )
}

function linkify(text: string) {
  const parts = text.split(URL_RE)
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <a key={i} href={p} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">
        {p}
      </a>
    ) : (
      p
    )
  )
}
