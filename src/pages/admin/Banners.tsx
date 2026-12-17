import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { formatDate } from '@/lib/format'
import type { Banner } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Checkbox, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { AdminHeader } from './AdminApp'
import { uploadSiteImage } from './upload'

export default function Banners() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Partial<Banner> | null>(null)
  const q = useQuery({ queryKey: ['admin-banners'], queryFn: async () => { const { data, error } = await supabase.from('banners').select('*').order('sort_order'); if (error) throw error; return data as Banner[] } })
  const done = () => { setEditing(null); qc.invalidateQueries({ queryKey: ['admin-banners'] }); qc.invalidateQueries({ queryKey: ['banners'] }) }
  return (
    <>
      <AdminHeader title="Homepage banners" description="The large pictures at the top of your homepage. Until you add one, the homepage shows an illustrated welcome. Wide photos (landscape) work best."
        actions={<Button onClick={() => setEditing({ placement: 'hero', is_active: true, sort_order: 0 })}><Plus className="size-4" aria-hidden />Add banner</Button>} />
      {q.isLoading ? <Skeleton className="h-48" /> : !q.data?.length ? <p className="border border-dashed border-line bg-ivory p-10 text-center text-ink-muted">No banners yet — the homepage is showing three temporary stock photos (Bridal, Designer backs, Festive). Add your own banners and they replace those slides automatically.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">{q.data.map((b) => {
          const now = Date.now()
          const scheduled = b.starts_at && new Date(b.starts_at).getTime() > now
          const ended = b.ends_at && new Date(b.ends_at).getTime() <= now
          return (
            <li key={b.id} className="border border-line bg-ivory">
              <div className="aspect-[16/7] bg-sand">{b.image_path && <img src={catalogueUrl(b.image_path)} alt="" className="h-full w-full object-cover" />}</div>
              <div className="flex items-start gap-3 p-4"><div className="flex-1"><p className="font-medium">{b.title}</p>
                <p className="mt-1 flex flex-wrap gap-2">{!b.is_active ? <Badge>Hidden</Badge> : ended ? <Badge>Ended {formatDate(b.ends_at)}</Badge> : scheduled ? <Badge tone="gold">Starts {formatDate(b.starts_at)}</Badge> : <Badge tone="success">Showing</Badge>}</p></div>
                <button type="button" onClick={() => setEditing(b)} className="flex size-10 items-center justify-center hover:bg-sand" aria-label={`Edit banner ${b.title}`}><Pencil className="size-4" aria-hidden /></button></div>
            </li>)
        })}</ul>
      )}
      {editing && <BannerSheet initial={editing} onClose={() => setEditing(null)} onDone={done} />}
    </>
  )
}

const toLocal = (iso: string | null | undefined) => (iso ? new Date(iso).toISOString().slice(0, 16) : '')

function BannerSheet({ initial, onClose, onDone }: { initial: Partial<Banner>; onClose: () => void; onDone: () => void }) {
  const [b, setB] = useState<Partial<Banner>>(initial)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!b.title?.trim()) { toast.error('Please add a headline'); return }
    if (!b.image_path) { toast.error('Please upload a picture'); return }
    if (b.image_path && !b.image_alt?.trim()) { toast.error('Please describe the picture for screen-reader users'); return }
    if (b.cta_href && !/^\/[A-Za-z0-9/_?=&.-]*$/.test(b.cta_href)) { toast.error('Button link must be a page on your shop, starting with / (e.g. /shop?occasion=bridal)'); return }
    setBusy(true)
    const row = { placement: 'hero', eyebrow: b.eyebrow || null, title: b.title.trim(), title_hi: b.title_hi || null, subtitle: b.subtitle || null, subtitle_hi: b.subtitle_hi || null,
      cta_label: b.cta_label || null, cta_href: b.cta_href || null, image_path: b.image_path, image_alt: b.image_alt ?? '', starts_at: b.starts_at || null, ends_at: b.ends_at || null,
      sort_order: Number(b.sort_order) || 0, is_active: b.is_active ?? true }
    const res = b.id ? await supabase.from('banners').update(row).eq('id', b.id) : await supabase.from('banners').insert(row)
    setBusy(false)
    if (res.error) { toast.error(friendlyError(res.error)); return }
    toast.success('Banner saved'); onDone()
  }
  async function remove() {
    if (!b.id || !confirm('Delete this banner?')) return
    const { error } = await supabase.from('banners').delete().eq('id', b.id)
    if (error) toast.error(friendlyError(error)); else onDone()
  }
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()} title={b.id ? 'Edit banner' : 'New banner'}>
      <form onSubmit={save} className="flex flex-col gap-5 p-6">
        <div>
          {b.image_path && <img src={catalogueUrl(b.image_path)} alt="" className="mb-2 aspect-[16/7] w-full object-cover" />}
          <label className="inline-flex h-10 cursor-pointer items-center border border-line px-4 text-sm hover:border-wine-700">{uploading ? 'Uploading…' : b.image_path ? 'Replace picture' : 'Upload picture'}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setUploading(true); try { setB({ ...b, image_path: await uploadSiteImage(file, 'banners') }) } catch (err) { toast.error(friendlyError(err)) } setUploading(false) }} /></label>
        </div>
        <TextField label="Describe the picture" value={b.image_alt ?? ''} onChange={(e) => setB({ ...b, image_alt: e.target.value })} hint="For blind shoppers, e.g. “Bride in a red zardozi blouse”" />
        <TextField label="Small text above headline" optionalLabel value={b.eyebrow ?? ''} onChange={(e) => setB({ ...b, eyebrow: e.target.value })} placeholder="Festive Edit 2026" />
        <TextField label="Headline" required value={b.title ?? ''} onChange={(e) => setB({ ...b, title: e.target.value })} maxLength={120} />
        <TextField label="Headline in Hindi" optionalLabel value={b.title_hi ?? ''} onChange={(e) => setB({ ...b, title_hi: e.target.value })} />
        <TextField label="Sub-text" optionalLabel value={b.subtitle ?? ''} onChange={(e) => setB({ ...b, subtitle: e.target.value })} maxLength={240} />
        <TextField label="Button text" optionalLabel value={b.cta_label ?? ''} onChange={(e) => setB({ ...b, cta_label: e.target.value })} placeholder="Shop bridal" />
        <TextField label="Button goes to" optionalLabel value={b.cta_href ?? ''} onChange={(e) => setB({ ...b, cta_href: e.target.value })} placeholder="/shop?occasion=bridal" hint="A page on your shop. Tip: open the page you want, copy everything after the website name." />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Show from" optionalLabel type="datetime-local" value={toLocal(b.starts_at)} onChange={(e) => setB({ ...b, starts_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
          <TextField label="Until" optionalLabel type="datetime-local" value={toLocal(b.ends_at)} onChange={(e) => setB({ ...b, ends_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        </div>
        <TextField label="Order" inputMode="numeric" value={String(b.sort_order ?? 0)} onChange={(e) => setB({ ...b, sort_order: Number(e.target.value.replace(/\D/g, '')) })} />
        <Checkbox label="Show on the homepage" checked={b.is_active ?? true} onChange={(e) => setB({ ...b, is_active: e.target.checked })} />
        <Button type="submit" loading={busy} disabled={uploading}>Save banner</Button>
        {b.id && <Button type="button" variant="ghost" className="text-danger" onClick={remove}>Delete banner</Button>}
      </form>
    </Sheet>
  )
}
