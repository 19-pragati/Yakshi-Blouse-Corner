import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { RotateCcw, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { asset } from '@/lib/asset'
import { MEDIA_SLOTS, isTemporary, type MediaItem, type MediaSlot } from '@/lib/homeMedia'
import { useSettings } from '@/lib/queries'
import { Badge } from '@/components/ui/misc'
import { Panel } from './AdminApp'
import { uploadSiteImage } from './upload'

/** Owner replaces every homepage photo here — no code, no redeploy. Stored in settings `home.media`. */
export function HomepagePictures() {
  const qc = useQueryClient()
  const { data } = useSettings()
  const current = (data?.['home.media'] as Partial<Record<MediaSlot, MediaItem>> | undefined) ?? {}
  const [busy, setBusy] = useState<MediaSlot | null>(null)

  async function save(next: Partial<Record<MediaSlot, MediaItem>>) {
    const { error } = await supabase.from('settings').upsert({ key: 'home.media', value: next, is_public: true, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) throw error
    qc.invalidateQueries({ queryKey: ['settings'] })
  }
  async function replace(slot: MediaSlot, file: File) {
    const alt = prompt('Describe this photo in a few words (for blind shoppers and Google):', current[slot]?.alt || MEDIA_SLOTS[slot].alt)
    if (alt === null) return
    setBusy(slot)
    try {
      const path = await uploadSiteImage(file, 'site')
      await save({ ...current, [slot]: { src: path, alt: alt.trim() || MEDIA_SLOTS[slot].alt } })
      toast.success('Photo updated on your homepage')
    } catch (e) { toast.error(friendlyError(e)) }
    setBusy(null)
  }
  async function reset(slot: MediaSlot) {
    if (!confirm('Go back to the temporary photo for this spot?')) return
    const next = { ...current }; delete next[slot]
    try { await save(next); toast.success('Reset') } catch (e) { toast.error(friendlyError(e)) }
  }

  const temps = (Object.keys(MEDIA_SLOTS) as MediaSlot[]).filter((s) => !current[s]?.src).length
  return (
    <Panel title="Homepage pictures">
      <p className="mb-5 text-sm text-ink-muted">
        {temps ? `${temps} spots still show temporary stock photos (labelled “Temporary photo” on the site). Replace them with your own pictures — portrait (tall) photos work best.` : 'All homepage photos are your own. Lovely!'}
        {' '}The big slideshow at the top uses <a href="/admin/banners" className="text-wine-700 underline">Homepage banners</a> once you add any.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(MEDIA_SLOTS) as MediaSlot[]).map((slot) => {
          const c = current[slot]
          const src = c?.src ? catalogueUrl(c.src)! : asset(MEDIA_SLOTS[slot].src)
          return (
            <li key={slot} className="border border-line bg-white p-3">
              <div className="relative aspect-[4/5] overflow-hidden bg-sand"><img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                {isTemporary(src) && <Badge tone="warning" className="absolute left-2 top-2">Temporary</Badge>}</div>
              <p className="mt-2 text-sm font-medium">{MEDIA_SLOTS[slot].label}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-line px-3 text-xs hover:border-wine-700 focus-within:outline focus-within:outline-2 focus-within:outline-wine-700">
                  <Upload className="size-3.5" aria-hidden />{busy === slot ? 'Uploading…' : 'Replace'}
                  <input type="file" accept="image/*" className="sr-only" disabled={busy !== null} onChange={(e) => { const f = e.target.files?.[0]; if (f) replace(slot, f); e.target.value = '' }} aria-label={`Replace photo: ${MEDIA_SLOTS[slot].label}`} />
                </label>
                {c?.src && <button type="button" onClick={() => reset(slot)} className="inline-flex h-9 items-center gap-1.5 px-2 text-xs text-ink-muted hover:text-danger"><RotateCcw className="size-3.5" aria-hidden />Reset</button>}
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
