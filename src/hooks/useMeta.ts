import { useEffect } from 'react'

const SITE = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const BRAND = 'Yakshi’s Blouse Corner'

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.content = value
}

/** Per-page title, description, canonical, Open Graph, robots and optional JSON-LD. */
export function useMeta({ title, description, image, path, noindex, jsonLd }: {
  title: string; description?: string; image?: string; path?: string; noindex?: boolean; jsonLd?: object | object[]
}) {
  useEffect(() => {
    const full = title.includes(BRAND) ? title : `${title} | ${BRAND}`
    document.title = full
    setMeta('property', 'og:title', full)
    if (description) { setMeta('name', 'description', description); setMeta('property', 'og:description', description) }
    setMeta('property', 'og:image', image ?? `${SITE || window.location.origin}/og-image.jpg`)
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
    const url = SITE + (path ?? window.location.pathname)
    setMeta('property', 'og:url', url)
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = url

    let script: HTMLScriptElement | null = null
    if (jsonLd) {
      script = document.createElement('script')
      script.type = 'application/ld+json'
      script.dataset.page = '1'
      script.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(script)
    }
    return () => { script?.remove() }
  }, [title, description, image, path, noindex, jsonLd])
}
