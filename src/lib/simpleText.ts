// A tiny, safe "simple text" format for owner-written pages, so nobody has to write HTML:
//   ## Heading      → section heading
//   ### Smaller     → sub-heading
//   - item          → bullet list
//   1. item         → numbered list
//   **bold**        → bold
//   [text](https://…) → link
// Everything is HTML-escaped first, so pasted content can never inject scripts.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:|\/)[^)\s]+)\)/g, (_m, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${t}</a>`)
}

export function simpleTextToHtml(src: string): string {
  if (src.trim().startsWith('<')) return src // legacy HTML (sanitised again at render time)
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let para: string[] = []
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = [] } }
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null } }
  for (const raw of src.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushPara(); closeList(); continue }
    const h = line.match(/^(#{2,3})\s+(.*)$/)
    const ul = line.match(/^\s*[-•*]\s+(.*)$/)
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (h) { flushPara(); closeList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`) }
    else if (ul || ol) {
      flushPara()
      const want = ul ? 'ul' : 'ol'
      if (list !== want) { closeList(); out.push(`<${want}>`); list = want }
      out.push(`<li>${inline((ul ?? ol)![1])}</li>`)
    } else { closeList(); para.push(line.trim()) }
  }
  flushPara(); closeList()
  return out.join('\n')
}
