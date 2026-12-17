import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { slugify } from '@/lib/format'
import type { Category, Collection } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Checkbox, TextAreaField, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { AdminHeader, Panel } from './AdminApp'
import { uploadSiteImage } from './upload'

type Kind = 'categories' | 'collections'
type Item = (Category | Collection) & { tagline?: string | null; banner_path?: string | null; is_featured?: boolean; show_in_nav?: boolean; image_path?: string | null }

export default function Taxonomy() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<{ kind: Kind; item: Partial<Item> } | null>(null)
  const q = useQuery({
    queryKey: ['admin-taxonomy'],
    queryFn: async () => {
      const [c, l] = await Promise.all([supabase.from('categories').select('*').order('sort_order').order('name'), supabase.from('collections').select('*').order('sort_order').order('name')])
      if (c.error) throw c.error; if (l.error) throw l.error
      return { categories: c.data as Item[], collections: l.data as Item[] }
    },
  })
  const done = () => { setEditing(null); qc.invalidateQueries({ queryKey: ['admin-taxonomy'] }); qc.invalidateQueries({ queryKey: ['categories'] }); qc.invalidateQueries({ queryKey: ['collections'] }) }

  const section = (kind: Kind, title: string, help: string) => (
    <Panel title={title} actions={<Button size="sm" onClick={() => setEditing({ kind, item: { is_active: true, sort_order: 0, ...(kind === 'categories' ? { show_in_nav: true } : {}) } })}><Plus className="size-4" aria-hidden />Add</Button>}>
      <p className="mb-4 text-sm text-ink-muted">{help}</p>
      {q.isLoading ? <Skeleton className="h-24" /> : !q.data?.[kind].length ? <p className="text-sm text-ink-muted">None yet.</p> : (
        <ul className="divide-y divide-line">{q.data[kind].map((it) => (
          <li key={it.id} className="flex items-center gap-3 py-3">
            <span className="flex-1"><span className="font-medium">{it.name}</span>{it.name_hi && <span className="text-ink-muted"> · {it.name_hi}</span>}</span>
            {!it.is_active && <Badge>Hidden</Badge>}{it.is_featured && <Badge tone="gold">On homepage</Badge>}
            <button type="button" onClick={() => setEditing({ kind, item: it })} className="flex size-10 items-center justify-center hover:bg-sand" aria-label={`Edit ${it.name}`}><Pencil className="size-4" aria-hidden /></button>
          </li>))}</ul>
      )}
    </Panel>
  )

  return (
    <>
      <AdminHeader title="Categories & collections" description="Categories are the main groups shown in the menu (e.g. Bridal, Silk). Collections are curated edits you can feature on the homepage (e.g. Diwali Edit)." />
      <div className="grid gap-6 lg:grid-cols-2">
        {section('categories', 'Categories', 'Each blouse belongs to one category.')}
        {section('collections', 'Collections', 'A blouse can be in several collections.')}
      </div>
      {editing && <EditSheet kind={editing.kind} initial={editing.item} onClose={() => setEditing(null)} onDone={done} />}
    </>
  )
}

function EditSheet({ kind, initial, onClose, onDone }: { kind: Kind; initial: Partial<Item>; onClose: () => void; onDone: () => void }) {
  const [it, setIt] = useState<Partial<Item>>(initial)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const imgKey = kind === 'categories' ? 'image_path' : 'banner_path'
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!it.name?.trim()) { toast.error('Please enter a name'); return }
    setBusy(true)
    const row: Record<string, unknown> = { name: it.name.trim(), name_hi: it.name_hi || null, slug: it.slug || slugify(it.name), description: it.description || null, sort_order: Number(it.sort_order) || 0, is_active: it.is_active ?? true, [imgKey]: (it as Record<string, unknown>)[imgKey] ?? null }
    if (kind === 'categories') row.show_in_nav = it.show_in_nav ?? true
    else { row.tagline = it.tagline || null; row.is_featured = it.is_featured ?? false }
    const res = it.id ? await supabase.from(kind).update(row).eq('id', it.id) : await supabase.from(kind).insert(row)
    setBusy(false)
    if (res.error) { toast.error(friendlyError(res.error)); return }
    toast.success('Saved'); onDone()
  }
  async function remove() {
    if (!it.id || !confirm(`Delete “${it.name}”? Blouses in it are not deleted${kind === 'categories' ? ' — they just won’t have a category' : ''}.`)) return
    const { error } = await supabase.from(kind).delete().eq('id', it.id)
    if (error) toast.error(friendlyError(error)); else { toast.success('Deleted'); onDone() }
  }
  const img = (it as Record<string, string | null | undefined>)[imgKey]
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()} title={`${it.id ? 'Edit' : 'New'} ${kind === 'categories' ? 'category' : 'collection'}`}>
      <form onSubmit={save} className="flex flex-col gap-5 p-6">
        <TextField label="Name" required value={it.name ?? ''} onChange={(e) => setIt({ ...it, name: e.target.value, ...(it.id ? {} : { slug: slugify(e.target.value) }) })} />
        <TextField label="Name in Hindi" optionalLabel value={it.name_hi ?? ''} onChange={(e) => setIt({ ...it, name_hi: e.target.value })} />
        <TextField label="Web address" value={it.slug ?? ''} onChange={(e) => setIt({ ...it, slug: slugify(e.target.value) })} />
        {kind === 'collections' && <TextField label="Tagline" optionalLabel value={it.tagline ?? ''} onChange={(e) => setIt({ ...it, tagline: e.target.value })} maxLength={160} />}
        <TextAreaField label="Description" optionalLabel value={it.description ?? ''} onChange={(e) => setIt({ ...it, description: e.target.value })} />
        <div>
          <p className="mb-2 text-sm font-medium">Image <span className="font-normal text-ink-muted">(optional)</span></p>
          {img && <img src={catalogueUrl(img)} alt="" className="mb-2 aspect-[4/5] w-40 object-cover" />}
          <label className="inline-flex h-10 cursor-pointer items-center border border-line px-4 text-sm hover:border-wine-700">{uploading ? 'Uploading…' : img ? 'Replace image' : 'Upload image'}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setUploading(true); try { const p = await uploadSiteImage(file, kind); setIt({ ...it, [imgKey]: p }) } catch (err) { toast.error(friendlyError(err)) } setUploading(false) }} /></label>
        </div>
        <TextField label="Order" inputMode="numeric" value={String(it.sort_order ?? 0)} onChange={(e) => setIt({ ...it, sort_order: Number(e.target.value.replace(/\D/g, '')) })} hint="Lower numbers appear first." />
        <Checkbox label="Visible on the shop" checked={it.is_active ?? true} onChange={(e) => setIt({ ...it, is_active: e.target.checked })} />
        {kind === 'categories' ? <Checkbox label="Show in the top menu" checked={it.show_in_nav ?? true} onChange={(e) => setIt({ ...it, show_in_nav: e.target.checked })} />
          : <Checkbox label="Feature on the homepage" checked={it.is_featured ?? false} onChange={(e) => setIt({ ...it, is_featured: e.target.checked })} />}
        <Button type="submit" loading={busy} disabled={uploading}>Save</Button>
        {it.id && <Button type="button" variant="ghost" className="text-danger" onClick={remove}>Delete</Button>}
      </form>
    </Sheet>
  )
}
