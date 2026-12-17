import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Camera, Copy, ExternalLink, ImagePlus, Loader2, RotateCw, Star, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { prepareImage, validateImageFile } from '@/lib/images'
import { useCategories, useCollections } from '@/lib/queries'
import { cn, formatINR, rupeesToPaise, skuFrom, slugify } from '@/lib/format'
import type { ImageView, Padding, Product, ProductStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Checkbox, SelectField, TextAreaField, TextField } from '@/components/ui/field'
import { PageLoader } from '@/components/layout/PageLoader'
import { AdminHeader, Panel } from './AdminApp'

interface Img { key: string; id?: string; storage_path: string; thumb_path: string | null; alt_text: string; view: ImageView; is_cover: boolean; is_tryon_asset: boolean; width?: number; height?: number; dominant_hex?: string; uploading?: boolean; file?: File; rotate?: number }
interface Var { key: string; id?: string; sku: string; size: string; colour_name: string; colour_hex: string; price_override: string; stock: string; existingStock?: number; low_stock_threshold: string }
interface FormState {
  id: string; isNew: boolean; name: string; name_hi: string; slug: string; slugTouched: boolean; description: string; status: ProductStatus; category_id: string
  price: string; compare_at: string; cost: string; fabric: string; neckline: string; back_design: string; sleeve_length: string; embroidery: string; closure: string
  padding: Padding | ''; occasions: string[]; colour_family: string; tags: string; care_instructions: string; is_made_to_order: boolean; made_to_order_days: string
  returnable: boolean; is_bestseller: boolean; seo_title: string; seo_description: string; collection_ids: string[]; images: Img[]; variants: Var[]
}

const OCCASIONS = ['bridal', 'festive', 'party', 'everyday']
const COLOUR_FAMILIES = ['Red', 'Maroon', 'Pink', 'Orange', 'Yellow', 'Gold', 'Green', 'Blue', 'Purple', 'Black', 'White', 'Silver', 'Beige', 'Brown', 'Multicolour']
const STANDARD_SIZES = ['32', '34', '36', '38', '40', '42', '44', 'Free size']
const SUGGEST = {
  fabric: ['Silk', 'Raw silk', 'Banarasi brocade', 'Cotton', 'Velvet', 'Georgette', 'Net', 'Organza', 'Linen', 'Satin', 'Chanderi'],
  neckline: ['Sweetheart', 'Boat neck', 'High neck', 'V neck', 'Square neck', 'Round neck', 'Halter', 'Collar'],
  back_design: ['Deep back', 'Keyhole', 'Tie-up / dori', 'Closed back', 'Window back', 'Potli buttons'],
  sleeve_length: ['Sleeveless', 'Cap sleeve', 'Short sleeve', 'Elbow length', 'Three-quarter', 'Full sleeve'],
  embroidery: ['Zardozi', 'Aari', 'Mirror work', 'Sequin', 'Thread work', 'Kantha', 'Gota patti', 'None'],
  closure: ['Front hooks', 'Back hooks', 'Side zip', 'Back zip', 'Tie-up'],
}
const k = () => Math.random().toString(36).slice(2)

function blank(): FormState {
  return { id: crypto.randomUUID(), isNew: true, name: '', name_hi: '', slug: '', slugTouched: false, description: '', status: 'draft', category_id: '', price: '', compare_at: '', cost: '',
    fabric: '', neckline: '', back_design: '', sleeve_length: '', embroidery: '', closure: '', padding: '', occasions: [], colour_family: '', tags: '', care_instructions: '',
    is_made_to_order: false, made_to_order_days: '', returnable: true, is_bestseller: false, seo_title: '', seo_description: '', collection_ids: [], images: [], variants: [] }
}

function fromProduct(p: Product, cost: number | null): FormState {
  const r = (n: number | null | undefined) => (n == null ? '' : String(n / 100))
  return {
    ...blank(), id: p.id, isNew: false, name: p.name, name_hi: p.name_hi ?? '', slug: p.slug, slugTouched: true, description: p.description, status: p.status,
    category_id: p.category_id ?? '', price: r(p.price_paise), compare_at: r(p.compare_at_paise), cost: r(cost), fabric: p.fabric ?? '', neckline: p.neckline ?? '',
    back_design: p.back_design ?? '', sleeve_length: p.sleeve_length ?? '', embroidery: p.embroidery ?? '', closure: p.closure ?? '', padding: p.padding ?? '',
    occasions: p.occasions, colour_family: p.colour_family ?? '', tags: p.tags.join(', '), care_instructions: p.care_instructions ?? '', is_made_to_order: p.is_made_to_order,
    made_to_order_days: p.made_to_order_days ? String(p.made_to_order_days) : '', returnable: p.returnable, is_bestseller: p.is_bestseller,
    seo_title: p.seo_title ?? '', seo_description: p.seo_description ?? '', collection_ids: (p.product_collections ?? []).map((c) => c.collection_id),
    images: [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ key: i.id, id: i.id, storage_path: i.storage_path, thumb_path: i.thumb_path, alt_text: i.alt_text, view: i.view, is_cover: i.is_cover, is_tryon_asset: i.is_tryon_asset })),
    variants: [...(p.product_variants ?? [])].filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ key: v.id, id: v.id, sku: v.sku, size: v.size, colour_name: v.colour_name ?? '', colour_hex: v.colour_hex ?? '', price_override: r(v.price_override_paise), stock: '', existingStock: v.stock_available, low_stock_threshold: String(v.low_stock_threshold) })),
  }
}

export default function ProductEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const categories = useCategories()
  const collections = useCollections()
  const [f, setF] = useState<FormState | null>(id ? null : blank())
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [dragOver, setDragOver] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const errorBox = useRef<HTMLDivElement>(null)

  const existing = useQuery({
    queryKey: ['admin-product', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const [{ data, error }, { data: cost }] = await Promise.all([
        supabase.from('products').select('*, product_images(*), product_variants(*), product_collections(collection_id)').eq('id', id!).single(),
        supabase.from('product_costs').select('cost_paise').eq('product_id', id!).maybeSingle(),
      ])
      if (error) throw error
      return { product: data as Product, cost: cost?.cost_paise ?? null }
    },
  })
  useEffect(() => { if (existing.data && !f) setF(fromProduct(existing.data.product, existing.data.cost)) }, [existing.data, f])

  // Warn before leaving with unsaved changes (also covers in-app navigation)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => { if (blocker.state === 'blocked') { if (confirm('You have unsaved changes. Leave without saving?')) blocker.proceed(); else blocker.reset() } }, [blocker])
  useEffect(() => { const fn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }; window.addEventListener('beforeunload', fn); return () => window.removeEventListener('beforeunload', fn) }, [dirty])

  const update = (patch: Partial<FormState>) => { setF((s) => (s ? { ...s, ...patch } : s)); setDirty(true) }
  const uploadingCount = f?.images.filter((i) => i.uploading).length ?? 0

  async function uploadOne(file: File, productId: string, key: string, rotate = 0) {
    try {
      const prep = await prepareImage(file, rotate)
      const name = crypto.randomUUID()
      const full = `products/${productId}/${name}.webp`
      const thumb = `products/${productId}/${name}-thumb.webp`
      const [a, b] = await Promise.all([
        supabase.storage.from('catalogue').upload(full, prep.full, { contentType: 'image/webp', cacheControl: '31536000', upsert: false }),
        supabase.storage.from('catalogue').upload(thumb, prep.thumb, { contentType: 'image/webp', cacheControl: '31536000', upsert: false }),
      ])
      if (a.error || b.error) throw a.error ?? b.error
      setF((s) => s && ({ ...s, images: s.images.map((i) => i.key === key ? { ...i, storage_path: full, thumb_path: thumb, width: prep.width, height: prep.height, dominant_hex: prep.dominantHex, uploading: false } : i) }))
    } catch (e) {
      toast.error(`${file.name}: ${friendlyError(e)}`)
      setF((s) => s && ({ ...s, images: s.images.filter((i) => i.key !== key) }))
    }
  }

  function addFiles(files: FileList | File[]) {
    if (!f) return
    const list = Array.from(files)
    const problems = list.map(validateImageFile).filter(Boolean) as string[]
    problems.forEach((p) => toast.error(p))
    const ok = list.filter((file) => !validateImageFile(file)).slice(0, 12 - f.images.length)
    if (list.length - problems.length > ok.length) toast.message('You can add up to 12 photos per blouse.')
    const views: ImageView[] = ['front', 'back', 'side', 'detail']
    const newImgs: Img[] = ok.map((file, n) => ({ key: k(), storage_path: URL.createObjectURL(file), thumb_path: null, alt_text: '', view: views[f.images.length + n] ?? 'detail', is_cover: f.images.length === 0 && n === 0, is_tryon_asset: false, uploading: true, file }))
    update({ images: [...f.images, ...newImgs] })
    newImgs.forEach((img) => uploadOne(img.file!, f.id, img.key))
  }

  function rotateImage(img: Img) {
    if (!img.file || !f) return
    const rotate = ((img.rotate ?? 0) + 90) % 360
    update({ images: f.images.map((i) => i.key === img.key ? { ...i, uploading: true, rotate } : i) })
    uploadOne(img.file, f.id, img.key, rotate)
  }

  function moveImage(idx: number, dir: -1 | 1) {
    if (!f) return
    const imgs = [...f.images]; const j = idx + dir
    if (j < 0 || j >= imgs.length) return
    ;[imgs[idx], imgs[j]] = [imgs[j], imgs[idx]]
    update({ images: imgs })
  }

  function addSize(size: string) {
    if (!f) return
    if (f.variants.some((v) => v.size.toLowerCase() === size.toLowerCase() && !v.colour_name)) { toast.message(`Size ${size} is already added`); return }
    update({ variants: [...f.variants, { key: k(), sku: skuFrom(f.name || 'Blouse', size), size, colour_name: '', colour_hex: '', price_override: '', stock: '1', low_stock_threshold: '1' }] })
  }

  function setVar(key: string, patch: Partial<Var>) { if (f) update({ variants: f.variants.map((v) => v.key === key ? { ...v, ...patch } : v) }) }

  function validate(s: FormState, status: ProductStatus): string[] {
    const e: string[] = []
    if (s.name.trim().length < 2) e.push('Give the blouse a name.')
    if (!s.slug) e.push('The web address (slug) is empty.')
    const price = rupeesToPaise(s.price)
    if (!(price > 0)) e.push('Enter the selling price.')
    if (s.compare_at && !(rupeesToPaise(s.compare_at) >= price)) e.push('“Original price” must be higher than the selling price (or leave it empty).')
    if (s.cost && !(rupeesToPaise(s.cost) >= 0)) e.push('Cost must be a number.')
    if (uploadingCount) e.push('Please wait for photos to finish uploading.')
    s.variants.forEach((v, i) => {
      if (!v.size.trim()) e.push(`Size row ${i + 1} has no size.`)
      if (!/^[A-Z0-9-]{3,40}$/.test(v.sku)) e.push(`Size ${v.size || i + 1}: SKU can only use capital letters, numbers and dashes.`)
      if (v.price_override && !(rupeesToPaise(v.price_override) > 0)) e.push(`Size ${v.size}: special price must be a number.`)
      if (!v.id && v.stock && !(Number(v.stock) >= 0)) e.push(`Size ${v.size}: stock must be 0 or more.`)
    })
    const combos = s.variants.map((v) => `${v.size.toLowerCase()}|${v.colour_name.toLowerCase()}`)
    if (new Set(combos).size !== combos.length) e.push('Two size rows have the same size and colour.')
    if (status === 'published') {
      if (!s.images.length) e.push('Add at least one photo before publishing.')
      if (!s.variants.length) e.push('Add at least one size before publishing.')
      if (s.images.some((i) => !i.alt_text.trim())) e.push('Describe every photo (for blind and low-vision shoppers) before publishing — e.g. “Back view showing the deep keyhole neck”.')
    }
    return e
  }

  async function save(status: ProductStatus = f!.status) {
    if (!f) return
    const errs = validate(f, status)
    setErrors(errs)
    if (errs.length) { setTimeout(() => errorBox.current?.focus(), 0); return }
    setSaving(true)
    const imgs = f.images.some((i) => i.is_cover) ? f.images : f.images.map((i, n) => ({ ...i, is_cover: n === 0 }))
    const payload = {
      id: f.id, slug: f.slug, name: f.name, name_hi: f.name_hi, description: f.description, status, category_id: f.category_id,
      price_paise: rupeesToPaise(f.price), compare_at_paise: f.compare_at ? rupeesToPaise(f.compare_at) : '', cost_paise: f.cost ? rupeesToPaise(f.cost) : '',
      fabric: f.fabric, neckline: f.neckline, back_design: f.back_design, sleeve_length: f.sleeve_length, embroidery: f.embroidery, closure: f.closure,
      padding: f.padding, occasions: f.occasions, colour_family: f.colour_family, tags: f.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      care_instructions: f.care_instructions, is_made_to_order: f.is_made_to_order, made_to_order_days: f.made_to_order_days, returnable: f.returnable,
      is_bestseller: f.is_bestseller, tryon_enabled: false, seo_title: f.seo_title, seo_description: f.seo_description, collection_ids: f.collection_ids,
      images: imgs.map((i) => ({ id: i.id ?? '', storage_path: i.storage_path, thumb_path: i.thumb_path, alt_text: i.alt_text, view: i.view, is_cover: i.is_cover, is_tryon_asset: i.is_tryon_asset, width: i.width, height: i.height, dominant_hex: i.dominant_hex })),
      variants: f.variants.map((v) => ({ id: v.id ?? '', sku: v.sku, size: v.size, colour_name: v.colour_name, colour_hex: v.colour_hex, price_override_paise: v.price_override ? rupeesToPaise(v.price_override) : '', stock: v.id ? undefined : Number(v.stock || 0), low_stock_threshold: Number(v.low_stock_threshold || 2) })),
    }
    const { error } = await supabase.rpc('admin_save_product', { p: payload })
    setSaving(false)
    if (error) { setErrors([friendlyError(error)]); toast.error(friendlyError(error)); return }
    setDirty(false)
    qc.invalidateQueries({ queryKey: ['admin-product'] }); qc.invalidateQueries({ queryKey: ['admin-products'] })
    qc.invalidateQueries({ queryKey: ['rail'] }); qc.invalidateQueries({ queryKey: ['shop'] }); qc.invalidateQueries({ queryKey: ['facets'] })
    toast.success(status === 'published' ? 'Published! It’s now live on your shop.' : status === 'archived' ? 'Archived — hidden from the shop.' : 'Saved as draft.')
    if (f.isNew) { setF(null); navigate(`/admin/products/${f.id}`, { replace: true }) }
    else { setF(null); existing.refetch() }
  }

  function duplicate() {
    if (!f) return
    const copy: FormState = { ...f, id: crypto.randomUUID(), isNew: true, name: `${f.name} (copy)`, slug: `${f.slug}-copy-${k().slice(0, 4)}`, status: 'draft', images: [],
      variants: f.variants.map((v) => ({ ...v, id: undefined, key: k(), sku: skuFrom(f.name, v.size, v.colour_name), stock: '0', existingStock: undefined })) }
    setDirty(false)
    setTimeout(() => {
      navigate('/admin/products/new')
      setF(copy); setDirty(true)
      toast.message('Copy created. Add photos for the new design, then save.')
    }, 0)
  }

  const margin = useMemo(() => {
    if (!f?.price || !f.cost) return null
    const p = rupeesToPaise(f.price); const c = rupeesToPaise(f.cost)
    return p > 0 && c >= 0 ? Math.round(((p - c) / p) * 100) : null
  }, [f?.price, f?.cost])

  if (id && (existing.isLoading || !f)) return existing.isError ? <p className="text-danger">{friendlyError(existing.error)}</p> : <PageLoader />
  if (!f) return <PageLoader />

  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} noValidate className="pb-28">
      <AdminHeader title={f.isNew ? 'Add a blouse' : f.name || 'Edit blouse'}
        description={f.isNew ? 'Fill in what you know — only the name, price and at least one photo and size are needed to publish.' : `Status: ${f.status === 'published' ? 'Live on the shop' : f.status}`}
        actions={!f.isNew && <>
          {f.status === 'published' && <Button asChild variant="secondary" size="sm"><a href={`/product/${f.slug}`} target="_blank" rel="noopener"><ExternalLink className="size-4" aria-hidden />View on shop</a></Button>}
          <Button type="button" variant="secondary" size="sm" onClick={duplicate}><Copy className="size-4" aria-hidden />Duplicate</Button>
        </>} />

      {errors.length > 0 && (
        <div ref={errorBox} tabIndex={-1} role="alert" className="mb-6 border border-danger/40 bg-[#fbeeee] p-4 text-sm focus:outline-2 focus:outline-danger">
          <p className="font-semibold text-danger">Please fix the following:</p><ul className="mt-2 list-disc pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Panel title={`Photos (${f.images.length}/12)`}>
            <div onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)} onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
              className={cn('flex flex-col items-center gap-3 border-2 border-dashed p-6 text-center transition-colors', dragOver ? 'border-wine-700 bg-wine-50' : 'border-line')}>
              <ImagePlus className="size-8 text-gold-ink" aria-hidden />
              <p className="text-sm text-ink-muted">Drag photos here, or choose from your phone or computer. We shrink them automatically so the shop stays fast.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => fileInput.current?.click()}><Upload className="size-4" aria-hidden />Choose photos</Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => cameraInput.current?.click()}><Camera className="size-4" aria-hidden />Take a photo</Button>
              </div>
              <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
              <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
            </div>
            {f.images.length > 0 && (
              <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {f.images.map((img, idx) => (
                  <li key={img.key} className={cn('border bg-white p-3', img.is_cover ? 'border-wine-700' : 'border-line')}>
                    <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                      <img src={img.uploading ? img.storage_path : catalogueUrl(img.thumb_path ?? img.storage_path)} alt="" className="h-full w-full object-cover" style={img.uploading && img.rotate ? { transform: `rotate(${img.rotate}deg)` } : undefined} />
                      {img.uploading && <div className="absolute inset-0 flex items-center justify-center bg-ivory/70" role="status"><Loader2 className="size-6 animate-spin text-wine-700" aria-hidden /><span className="sr-only">Uploading</span></div>}
                      {img.is_cover && <span className="absolute left-2 top-2 bg-wine-700 px-2 py-0.5 text-xs font-semibold text-ivory">Cover</span>}
                    </div>
                    <div className="mt-3 flex flex-col gap-2">
                      <label className="text-xs font-medium">View
                        <select value={img.view} onChange={(e) => update({ images: f.images.map((i) => i.key === img.key ? { ...i, view: e.target.value as ImageView } : i) })} className="mt-1 h-9 w-full border border-line bg-ivory px-2 text-sm">
                          <option value="front">Front</option><option value="back">Back</option><option value="side">Side</option><option value="detail">Close-up / detail</option><option value="other">Other</option>
                        </select></label>
                      <label className="text-xs font-medium">Describe this photo
                        <input value={img.alt_text} onChange={(e) => update({ images: f.images.map((i) => i.key === img.key ? { ...i, alt_text: e.target.value } : i) })} maxLength={250}
                          placeholder="e.g. Front of maroon silk blouse with gold zari neckline" className="mt-1 h-9 w-full border border-line bg-ivory px-2 text-sm" /></label>
                      <div className="flex flex-wrap gap-1">
                        <button type="button" onClick={() => moveImage(idx, -1)} disabled={idx === 0} className="flex size-9 items-center justify-center border border-line disabled:opacity-30" aria-label={`Move photo ${idx + 1} earlier`}><ArrowUp className="size-4" aria-hidden /></button>
                        <button type="button" onClick={() => moveImage(idx, 1)} disabled={idx === f.images.length - 1} className="flex size-9 items-center justify-center border border-line disabled:opacity-30" aria-label={`Move photo ${idx + 1} later`}><ArrowDown className="size-4" aria-hidden /></button>
                        {img.file && <button type="button" onClick={() => rotateImage(img)} disabled={img.uploading} className="flex size-9 items-center justify-center border border-line disabled:opacity-30" aria-label={`Rotate photo ${idx + 1}`}><RotateCw className="size-4" aria-hidden /></button>}
                        <button type="button" onClick={() => update({ images: f.images.map((i) => ({ ...i, is_cover: i.key === img.key })) })} className={cn('flex h-9 items-center gap-1 border px-2 text-xs', img.is_cover ? 'border-wine-700 text-wine-700' : 'border-line')} aria-pressed={img.is_cover}><Star className="size-3.5" aria-hidden />Cover</button>
                        <button type="button" onClick={() => update({ images: f.images.filter((i) => i.key !== img.key) })} className="ml-auto flex size-9 items-center justify-center border border-line text-danger" aria-label={`Remove photo ${idx + 1}`}><Trash2 className="size-4" aria-hidden /></button>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Name & description">
            <div className="grid gap-5 md:grid-cols-2">
              <TextField label="Blouse name" required value={f.name} maxLength={120} onChange={(e) => update({ name: e.target.value, ...(f.slugTouched ? {} : { slug: slugify(e.target.value) }) })} placeholder="e.g. Maroon Zardozi Bridal Blouse" />
              <TextField label="Name in Hindi" optionalLabel value={f.name_hi} maxLength={120} onChange={(e) => update({ name_hi: e.target.value })} lang="hi" />
              <TextField label="Web address" value={f.slug} onChange={(e) => update({ slug: slugify(e.target.value), slugTouched: true })} hint={`yourshop/product/${f.slug || '…'}`} shellClassName="md:col-span-2" />
              <TextAreaField label="Description" value={f.description} maxLength={5000} onChange={(e) => update({ description: e.target.value })} shellClassName="md:col-span-2" placeholder="What makes it special — the work, the feel of the fabric, how to style it." />
            </div>
          </Panel>

          <Panel title="Design details">
            <p className="mb-4 text-sm text-ink-muted">These power the shop’s filters and search. Pick a suggestion or type your own.</p>
            <div className="grid gap-5 md:grid-cols-2">
              {(Object.keys(SUGGEST) as (keyof typeof SUGGEST)[]).map((key) => (
                <div key={key}>
                  <TextField label={{ fabric: 'Fabric', neckline: 'Neckline', back_design: 'Back design', sleeve_length: 'Sleeve length', embroidery: 'Embroidery / work', closure: 'Closure' }[key]}
                    list={`dl-${key}`} value={f[key]} onChange={(e) => update({ [key]: e.target.value } as Partial<FormState>)} maxLength={60} />
                  <datalist id={`dl-${key}`}>{SUGGEST[key].map((s) => <option key={s} value={s} />)}</datalist>
                </div>
              ))}
              <SelectField label="Main colour" value={f.colour_family} onChange={(e) => update({ colour_family: e.target.value })} hint="Used for “Shop by colour”.">
                <option value="">Choose…</option>{COLOUR_FAMILIES.map((c) => <option key={c} value={c}>{c}</option>)}</SelectField>
              <SelectField label="Padding" value={f.padding} onChange={(e) => update({ padding: e.target.value as Padding | '' })}>
                <option value="">Not specified</option><option value="padded">Padded</option><option value="non_padded">Non-padded</option><option value="optional">Padding optional</option></SelectField>
              <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium">Occasions</legend>
                <div className="flex flex-wrap gap-2">{OCCASIONS.map((o) => (
                  <label key={o} className={cn('flex h-10 cursor-pointer items-center gap-2 border px-3 text-sm capitalize', f.occasions.includes(o) ? 'border-wine-700 bg-wine-50' : 'border-line')}>
                    <input type="checkbox" className="accent-wine-700" checked={f.occasions.includes(o)} onChange={(e) => update({ occasions: e.target.checked ? [...f.occasions, o] : f.occasions.filter((x) => x !== o) })} />{o}</label>))}</div></fieldset>
              <TextField label="Search words" optionalLabel value={f.tags} onChange={(e) => update({ tags: e.target.value })} hint="Comma separated, e.g. wedding, kanjivaram, mirror" shellClassName="md:col-span-2" />
              <TextAreaField label="Care instructions" optionalLabel value={f.care_instructions} onChange={(e) => update({ care_instructions: e.target.value })} shellClassName="md:col-span-2" placeholder="e.g. Dry clean only. Store folded in muslin." />
            </div>
          </Panel>

          <Panel title="Sizes & stock">
            <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-sm text-ink-muted">Quick add:</span>
              {STANDARD_SIZES.map((s) => <button key={s} type="button" onClick={() => addSize(s)} className="h-9 border border-line px-3 text-sm hover:border-wine-700">+ {s}</button>)}
              <button type="button" onClick={() => addSize('')} className="h-9 border border-wine-700 px-3 text-sm text-wine-700">+ Other</button></div>
            {f.variants.length === 0 ? <p className="text-sm text-ink-muted">No sizes yet. Add the sizes you have in stock.</p> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
                <caption className="sr-only">Sizes, colours and stock</caption>
                <thead><tr className="text-xs uppercase tracking-wider text-ink-muted"><th scope="col" className="pb-2">Size</th><th scope="col">Colour name</th><th scope="col">Swatch</th><th scope="col">{f.isNew ? 'Stock' : 'Stock now'}</th><th scope="col">Special price ₹</th><th scope="col">SKU</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
                <tbody>{f.variants.map((v) => (
                  <tr key={v.key} className="border-t border-line">
                    <td className="py-2 pr-2"><input aria-label="Size" value={v.size} onChange={(e) => setVar(v.key, { size: e.target.value })} className="h-9 w-20 border border-line bg-ivory px-2" /></td>
                    <td className="pr-2"><input aria-label={`Colour name for size ${v.size}`} value={v.colour_name} onChange={(e) => setVar(v.key, { colour_name: e.target.value })} placeholder="optional" className="h-9 w-28 border border-line bg-ivory px-2" /></td>
                    <td className="pr-2"><input aria-label={`Colour swatch for size ${v.size}`} type="color" value={v.colour_hex || '#722f37'} onChange={(e) => setVar(v.key, { colour_hex: e.target.value.toUpperCase() })} className="h-9 w-12 border border-line bg-ivory" /></td>
                    <td className="pr-2">{v.id ? <span className="inline-flex items-center gap-2">{v.existingStock}<Link to="/admin/inventory" className="text-xs text-wine-700 underline">adjust</Link></span>
                      : <input aria-label={`Opening stock for size ${v.size}`} inputMode="numeric" value={v.stock} onChange={(e) => setVar(v.key, { stock: e.target.value.replace(/\D/g, '') })} className="h-9 w-16 border border-line bg-ivory px-2" />}</td>
                    <td className="pr-2"><input aria-label={`Special price for size ${v.size}`} inputMode="decimal" value={v.price_override} onChange={(e) => setVar(v.key, { price_override: e.target.value })} placeholder="same" className="h-9 w-24 border border-line bg-ivory px-2" /></td>
                    <td className="pr-2"><input aria-label={`SKU for size ${v.size}`} value={v.sku} onChange={(e) => setVar(v.key, { sku: e.target.value.toUpperCase() })} className="h-9 w-40 border border-line bg-ivory px-2 font-mono text-xs" /></td>
                    <td><button type="button" onClick={() => update({ variants: f.variants.filter((x) => x.key !== v.key) })} className="flex size-9 items-center justify-center text-danger" aria-label={`Remove size ${v.size}`}><Trash2 className="size-4" aria-hidden /></button></td>
                  </tr>))}</tbody></table></div>
            )}
            <p className="mt-3 text-xs text-ink-muted">Stock for existing sizes is changed on the Stock page, so every change is recorded with a reason.</p>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Price">
            <div className="flex flex-col gap-4">
              <TextField label="Selling price (₹)" required inputMode="decimal" value={f.price} onChange={(e) => update({ price: e.target.value })} placeholder="2499" />
              <TextField label="Original price (₹)" optionalLabel inputMode="decimal" value={f.compare_at} onChange={(e) => update({ compare_at: e.target.value })} hint="Only if genuinely reduced — shows as a crossed-out price." />
              <TextField label="Your cost (₹)" optionalLabel inputMode="decimal" value={f.cost} onChange={(e) => update({ cost: e.target.value })} hint={margin != null ? `Private. Profit margin: ${margin}% (${formatINR(rupeesToPaise(f.price) - rupeesToPaise(f.cost))} per piece)` : 'Private — never shown to customers. Used for profit reports.'} />
            </div>
          </Panel>
          <Panel title="Where it appears">
            <div className="flex flex-col gap-4">
              <SelectField label="Category" value={f.category_id} onChange={(e) => update({ category_id: e.target.value })} hint={!categories.data?.length ? 'No categories yet — create them under Categories.' : undefined}>
                <option value="">None</option>{categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
              {(collections.data?.length ?? 0) > 0 && (
                <fieldset><legend className="mb-2 text-sm font-medium">Collections</legend><div className="flex flex-col gap-2">
                  {collections.data!.map((c) => <Checkbox key={c.id} label={c.name} checked={f.collection_ids.includes(c.id)} onChange={(e) => update({ collection_ids: e.target.checked ? [...f.collection_ids, c.id] : f.collection_ids.filter((x) => x !== c.id) })} />)}</div></fieldset>
              )}
              <Checkbox label="Show as Bestseller" checked={f.is_bestseller} onChange={(e) => update({ is_bestseller: e.target.checked })} />
            </div>
          </Panel>
          <Panel title="Made to order & returns">
            <div className="flex flex-col gap-4">
              <Checkbox label="Made to order" description="Stitched after the customer orders — stock isn’t counted." checked={f.is_made_to_order} onChange={(e) => update({ is_made_to_order: e.target.checked, ...(e.target.checked ? { returnable: false } : {}) })} />
              {f.is_made_to_order && <TextField label="Days to make" inputMode="numeric" value={f.made_to_order_days} onChange={(e) => update({ made_to_order_days: e.target.value.replace(/\D/g, '') })} />}
              <Checkbox label="Can be returned / exchanged" checked={f.returnable} onChange={(e) => update({ returnable: e.target.checked })} />
            </div>
          </Panel>
          <details className="border border-line bg-ivory p-5"><summary className="cursor-pointer font-semibold">Google search preview (optional)</summary>
            <div className="mt-4 flex flex-col gap-4">
              <TextField label="Search title" value={f.seo_title} maxLength={70} onChange={(e) => update({ seo_title: e.target.value })} hint={`${f.seo_title.length}/70 — leave empty to use the name`} />
              <TextAreaField label="Search description" value={f.seo_description} maxLength={170} onChange={(e) => update({ seo_description: e.target.value })} hint={`${f.seo_description.length}/170`} />
            </div></details>
          {!f.isNew && f.status !== 'archived' && <Button type="button" variant="ghost" className="text-danger" onClick={() => { if (confirm('Archive this blouse? It will disappear from the shop but its order history is kept. You can restore it later.')) save('archived') }}>Archive this blouse</Button>}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-ivory/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="mr-auto text-sm text-ink-muted" aria-live="polite">{uploadingCount ? `Uploading ${uploadingCount} photo${uploadingCount > 1 ? 's' : ''}…` : dirty ? 'Unsaved changes' : 'All changes saved'}</p>
          {f.status === 'published'
            ? <><Button type="button" variant="secondary" onClick={() => save('draft')} loading={saving}>Unpublish</Button><Button type="submit" loading={saving} disabled={uploadingCount > 0}>Save changes</Button></>
            : <><Button type="button" variant="secondary" onClick={() => save(f.status === 'archived' ? 'archived' : 'draft')} loading={saving} disabled={uploadingCount > 0}>Save draft</Button><Button type="button" onClick={() => save('published')} loading={saving} disabled={uploadingCount > 0}>Publish</Button></>}
        </div>
      </div>
    </form>
  )
}
