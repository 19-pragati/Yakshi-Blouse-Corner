import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { INDIAN_STATES, cn, formatINR, isValidIndianMobile, normaliseMobile, rupeesToPaise } from '@/lib/format'
import type { ShippingRule } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Checkbox, TextAreaField, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { AdminHeader, Panel } from './AdminApp'
import { HomepagePictures } from './HomepagePictures'

type Hours = { day: string; open: string; close: string; closed?: boolean }[]
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const TABS = ['Shop details', 'Payments', 'Delivery', 'Homepage'] as const

export default function SettingsPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Shop details')
  const q = useQuery({ queryKey: ['admin-settings'], queryFn: async () => { const { data, error } = await supabase.from('settings').select('key, value'); if (error) throw error; return Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<string, unknown> } })
  const [s, setS] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (q.data) setS(q.data) }, [q.data])
  const str = (k: string) => (s[k] as string | null) ?? ''
  const set = (k: string, v: unknown) => setS((p) => ({ ...p, [k]: v }))

  async function save(keys: string[], overrides: Record<string, unknown> = {}) {
    const all = { ...s, ...overrides }
    for (const k of ['store.whatsapp', 'store.phone']) if (keys.includes(k) && str(k) && !isValidIndianMobile(str(k))) { toast.error('Please enter 10-digit Indian mobile numbers for WhatsApp and phone.'); return }
    if (keys.includes('payments.upi_id') && s['payments.upi_enabled'] && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(str('payments.upi_id'))) { toast.error('Please enter a valid UPI ID, like yourname@okicici, before turning UPI on.'); return }
    for (const k of ['store.map_url', 'store.instagram']) if (keys.includes(k) && str(k) && !/^https:\/\//.test(str(k))) { toast.error('Links must start with https://'); return }
    setBusy(true)
    const rows = keys.map((key) => {
      let value = all[key] ?? null
      if (typeof value === 'string') { value = value.trim() || null; if ((key === 'store.whatsapp' || key === 'store.phone') && value) value = normaliseMobile(value as string) }
      return { key, value, is_public: true, updated_at: new Date().toISOString() }
    })
    const { error } = await supabase.from('settings').upsert(rows, { onConflict: 'key' })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success('Saved — your shop is updated'); qc.invalidateQueries({ queryKey: ['settings'] }); qc.invalidateQueries({ queryKey: ['admin-settings'] })
  }

  if (q.isLoading) return <Skeleton className="h-96" />
  const hours: Hours = (s['store.hours'] as Hours)?.length ? (s['store.hours'] as Hours) : DAYS.map((d) => ({ day: d, open: '10:30', close: '20:00', closed: d === 'Sunday' }))

  return (
    <>
      <AdminHeader title="Shop settings" description="Changes appear on your shop as soon as you press Save — no developer needed." />
      <div role="tablist" aria-label="Settings sections" className="no-scrollbar mb-6 flex max-w-full overflow-x-auto border border-line bg-ivory">
        {TABS.map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('h-11 shrink-0 px-5 text-sm', tab === t ? 'bg-wine-700 text-ivory' : 'hover:bg-sand')}>{t}</button>)}
      </div>

      {tab === 'Shop details' && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Contact details">
            <div className="flex flex-col gap-4">
              <TextField label="WhatsApp number" type="tel" value={str('store.whatsapp')} onChange={(e) => set('store.whatsapp', e.target.value)} hint="Shows the WhatsApp chat button across the shop." />
              <TextField label="Phone" type="tel" optionalLabel value={str('store.phone')} onChange={(e) => set('store.phone', e.target.value)} />
              <TextField label="Email" type="email" optionalLabel value={str('store.email')} onChange={(e) => set('store.email', e.target.value)} />
              <TextAreaField label="Boutique address" optionalLabel value={str('store.address')} onChange={(e) => set('store.address', e.target.value)} />
              <TextField label="Google Maps link" optionalLabel value={str('store.map_url')} onChange={(e) => set('store.map_url', e.target.value)} hint="In Google Maps, press Share → Copy link." />
              <TextField label="Instagram page link" optionalLabel value={str('store.instagram')} onChange={(e) => set('store.instagram', e.target.value)} placeholder="https://instagram.com/…" />
              <Button onClick={() => save(['store.whatsapp', 'store.phone', 'store.email', 'store.address', 'store.map_url', 'store.instagram'])} loading={busy} className="self-start">Save contact details</Button>
            </div>
          </Panel>
          <div className="flex flex-col gap-6">
            <Panel title="Boutique hours">
              <ul className="flex flex-col gap-2">{hours.map((h, i) => (
                <li key={h.day} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-24 font-medium">{h.day}</span>
                  <label className="flex items-center gap-1.5"><input type="checkbox" className="size-4 accent-wine-700" checked={!h.closed} onChange={(e) => set('store.hours', hours.map((x, j) => j === i ? { ...x, closed: !e.target.checked } : x))} />Open</label>
                  {!h.closed && <><input type="time" aria-label={`${h.day} opening time`} value={h.open} onChange={(e) => set('store.hours', hours.map((x, j) => j === i ? { ...x, open: e.target.value } : x))} className="h-9 border border-line bg-ivory px-2" />
                    <span>to</span><input type="time" aria-label={`${h.day} closing time`} value={h.close} onChange={(e) => set('store.hours', hours.map((x, j) => j === i ? { ...x, close: e.target.value } : x))} className="h-9 border border-line bg-ivory px-2" /></>}
                </li>))}</ul>
              <Button onClick={() => save(['store.hours'], { 'store.hours': hours })} loading={busy} className="mt-4">Save hours</Button>
            </Panel>
            <Panel title="Legal details">
              <div className="flex flex-col gap-4">
                <TextField label="GSTIN" optionalLabel value={str('store.gstin')} onChange={(e) => set('store.gstin', e.target.value.toUpperCase())} hint="Only if registered. Without it, invoices are labelled “Order receipt”." />
                <TextAreaField label="Grievance officer (name, email, phone)" optionalLabel value={str('store.grievance_officer')} onChange={(e) => set('store.grievance_officer', e.target.value)} hint="Indian e-commerce rules require a named contact for complaints." />
                <Button onClick={() => save(['store.gstin', 'store.grievance_officer'])} loading={busy} className="self-start">Save</Button>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'Payments' && (
        <Panel title="How customers can pay" className="max-w-2xl">
          <div className="flex flex-col gap-5">
            <Checkbox label="Cash on Delivery" description="Customers pay the courier. Set any COD charge per delivery zone in the Delivery tab." checked={s['payments.cod_enabled'] !== false} onChange={(e) => set('payments.cod_enabled', e.target.checked)} />
            <Checkbox label="UPI payment (you verify manually)" description="Customers see your UPI ID and QR code, pay, and send the transaction ID. Orders are only marked paid when you confirm the money arrived." checked={s['payments.upi_enabled'] === true} onChange={(e) => set('payments.upi_enabled', e.target.checked)} />
            {s['payments.upi_enabled'] === true && <>
              <TextField label="Your business UPI ID" value={str('payments.upi_id')} onChange={(e) => set('payments.upi_id', e.target.value.trim())} placeholder="yakshiboutique@okaxis" />
              <TextField label="Name shown in UPI apps" value={str('payments.upi_payee_name')} onChange={(e) => set('payments.upi_payee_name', e.target.value)} placeholder="Yakshi's Blouse Corner" />
            </>}
            <TextField label="Maximum quantity of one item per order" inputMode="numeric" value={String(s['checkout.max_qty_per_item'] ?? 5)} onChange={(e) => set('checkout.max_qty_per_item', Number(e.target.value.replace(/\D/g, '')) || 1)} />
            <p className="text-sm text-ink-muted">Online card/UPI gateway (Razorpay) can be added later — it needs your business KYC and charges about 2% per payment.</p>
            <Button onClick={() => save(['payments.cod_enabled', 'payments.upi_enabled', 'payments.upi_id', 'payments.upi_payee_name', 'checkout.max_qty_per_item'])} loading={busy} className="self-start">Save payment settings</Button>
          </div>
        </Panel>
      )}

      {tab === 'Delivery' && <ShippingRules />}

      {tab === 'Homepage' && (<div className="flex flex-col gap-6">
        <HomepagePictures />
        <Panel title="Homepage text" className="max-w-2xl">
          <div className="flex flex-col gap-4">
            <TextField label="Announcement bar" optionalLabel value={str('store.announcement')} onChange={(e) => set('store.announcement', e.target.value)} maxLength={120} hint="The thin strip at the very top. Leave empty to hide it." />
            <TextField label="Tagline" value={str('store.tagline')} onChange={(e) => set('store.tagline', e.target.value)} maxLength={120} />
            <TextField label="Story heading" value={str('home.story_title')} onChange={(e) => set('home.story_title', e.target.value)} />
            <TextAreaField label="Your story" value={str('home.story_body')} onChange={(e) => set('home.story_body', e.target.value)} hint="A few honest sentences about the boutique. Leave empty to hide this section." />
            <Button onClick={() => save(['store.announcement', 'store.tagline', 'home.story_title', 'home.story_body'])} loading={busy} className="self-start">Save homepage text</Button>
          </div>
        </Panel>
      </div>)}
    </>
  )
}

function ShippingRules() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Partial<ShippingRule> | null>(null)
  const q = useQuery({ queryKey: ['admin-shipping'], queryFn: async () => { const { data, error } = await supabase.from('shipping_rules').select('*').order('priority', { ascending: false }); if (error) throw error; return data as ShippingRule[] } })
  return (
    <Panel title="Delivery zones & charges" actions={<Button size="sm" onClick={() => setEditing({ name: '', states: [], pin_prefixes: [], base_fee_paise: 0, cod_available: true, cod_fee_paise: 0, eta_min_days: 3, eta_max_days: 7, priority: 0, is_active: true })}><Plus className="size-4" aria-hidden />Add zone</Button>}>
      <p className="mb-4 text-sm text-ink-muted">Customers can only order to places covered by an active zone. A simple start: one zone called “All India” with no states or PIN codes selected. More specific zones (e.g. your own city) win over general ones.</p>
      {q.isLoading ? <Skeleton className="h-32" /> : !q.data?.length ? <p className="border border-dashed border-danger/40 bg-[#fbeeee] p-4 text-sm text-danger">No delivery zones yet — checkout will not accept home-delivery orders until you add one.</p> : (
        <ul className="divide-y divide-line">{q.data.map((r) => (
          <li key={r.id}><button type="button" onClick={() => setEditing(r)} className="flex w-full flex-wrap items-center gap-3 py-3 text-left hover:bg-sand/50">
            <span className="font-medium">{r.name}</span>
            <span className="text-sm text-ink-muted">{r.pin_prefixes.length ? `PIN ${r.pin_prefixes.join(', ')}…` : r.states.length ? r.states.join(', ') : 'Everywhere in India'}</span>
            <span className="ml-auto text-sm">{r.base_fee_paise ? formatINR(r.base_fee_paise) : 'Free'}{r.free_above_paise ? `, free above ${formatINR(r.free_above_paise)}` : ''} · {r.eta_min_days}–{r.eta_max_days} days · {r.cod_available ? `COD${r.cod_fee_paise ? ` +${formatINR(r.cod_fee_paise)}` : ''}` : 'No COD'}</span>
            {!r.is_active && <Badge>Off</Badge>}</button></li>))}</ul>
      )}
      {editing && <RuleSheet initial={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); qc.invalidateQueries({ queryKey: ['admin-shipping'] }) }} />}
    </Panel>
  )
}

function RuleSheet({ initial, onClose, onDone }: { initial: Partial<ShippingRule>; onClose: () => void; onDone: () => void }) {
  const r = (n?: number | null) => (n == null ? '' : String(n / 100))
  const [f, setF] = useState({ name: initial.name ?? '', states: initial.states ?? [], pins: (initial.pin_prefixes ?? []).join(', '), fee: r(initial.base_fee_paise), free: r(initial.free_above_paise), cod: initial.cod_available ?? true, codFee: r(initial.cod_fee_paise), min: String(initial.eta_min_days ?? 3), max: String(initial.eta_max_days ?? 7), active: initial.is_active ?? true })
  const [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const pins = f.pins.split(/[,\s]+/).map((p) => p.trim()).filter(Boolean)
    if (!f.name.trim()) { toast.error('Please name this zone'); return }
    if (pins.some((p) => !/^[1-9]\d{0,5}$/.test(p))) { toast.error('PIN code starts must be 1–6 digits, e.g. 700 or 560001'); return }
    if (Number(f.max) < Number(f.min)) { toast.error('Maximum days must be at least the minimum'); return }
    setBusy(true)
    const row = { name: f.name.trim(), states: f.states, pin_prefixes: pins, base_fee_paise: rupeesToPaise(f.fee || 0), free_above_paise: f.free ? rupeesToPaise(f.free) : null, cod_available: f.cod, cod_fee_paise: rupeesToPaise(f.codFee || 0), eta_min_days: Number(f.min), eta_max_days: Number(f.max), priority: pins.length ? 20 : f.states.length ? 10 : 0, is_active: f.active }
    const res = initial.id ? await supabase.from('shipping_rules').update(row).eq('id', initial.id) : await supabase.from('shipping_rules').insert(row)
    setBusy(false)
    if (res.error) { toast.error(friendlyError(res.error)); return }
    toast.success('Delivery zone saved'); onDone()
  }
  async function remove() {
    if (!initial.id || !confirm('Delete this delivery zone?')) return
    const { error } = await supabase.from('shipping_rules').delete().eq('id', initial.id)
    if (error) toast.error(friendlyError(error)); else onDone()
  }
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()} title={initial.id ? 'Edit delivery zone' : 'New delivery zone'}>
      <form onSubmit={save} className="flex flex-col gap-5 p-6">
        <TextField label="Zone name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="All India" />
        <TextField label="Delivery charge (₹)" inputMode="decimal" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} placeholder="0 for free" />
        <TextField label="Free delivery above (₹)" optionalLabel inputMode="decimal" value={f.free} onChange={(e) => setF({ ...f, free: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Delivery days — from" inputMode="numeric" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value.replace(/\D/g, '') })} />
          <TextField label="to" inputMode="numeric" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value.replace(/\D/g, '') })} />
        </div>
        <p className="-mt-3 text-xs text-ink-muted">Shown to customers as an estimate after dispatch. Use your courier’s typical times.</p>
        <Checkbox label="Cash on Delivery available here" checked={f.cod} onChange={(e) => setF({ ...f, cod: e.target.checked })} />
        {f.cod && <TextField label="COD charge (₹)" inputMode="decimal" value={f.codFee} onChange={(e) => setF({ ...f, codFee: e.target.value })} placeholder="0" />}
        <details><summary className="cursor-pointer text-sm font-medium">Limit to certain states or PIN codes (optional)</summary>
          <div className="mt-3 flex flex-col gap-4">
            <TextField label="PIN codes starting with" value={f.pins} onChange={(e) => setF({ ...f, pins: e.target.value })} placeholder="700, 711, 560001" hint="Comma separated. 700 covers all of Kolkata 700xxx." />
            <fieldset><legend className="mb-2 text-sm font-medium">States</legend><div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto border border-line p-2 sm:grid-cols-2">
              {INDIAN_STATES.map((st) => <label key={st} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-wine-700" checked={f.states.includes(st)} onChange={(e) => setF({ ...f, states: e.target.checked ? [...f.states, st] : f.states.filter((x) => x !== st) })} />{st}</label>)}</div></fieldset>
          </div></details>
        <Checkbox label="Zone is active" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
        <Button type="submit" loading={busy}>Save zone</Button>
        {initial.id && <Button type="button" variant="ghost" className="text-danger" onClick={remove}><Trash2 className="size-4" aria-hidden />Delete zone</Button>}
      </form>
    </Sheet>
  )
}
