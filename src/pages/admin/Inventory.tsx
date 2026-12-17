import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { cn, formatDateTime, formatINR } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { SelectField, TextField } from '@/components/ui/field'
import { Badge, ErrorState, Skeleton } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { AdminHeader } from './AdminApp'

interface Row { id: string; sku: string; size: string; colour_name: string | null; stock_available: number; stock_damaged: number; low_stock_threshold: number; product_id: string; products: { name: string; price_paise: number; is_made_to_order: boolean; status: string } }
const REASONS = [
  { v: 'restock', label: 'New stock arrived', sign: 1 }, { v: 'return', label: 'Customer return put back', sign: 1 },
  { v: 'damaged', label: 'Damaged / unsellable', sign: -1 }, { v: 'correction', label: 'Correction after counting', sign: 0 },
] as const

export default function Inventory() {
  const [params, setParams] = useSearchParams()
  const low = params.get('low') === '1'
  const qc = useQueryClient()
  const [adjust, setAdjust] = useState<Row | null>(null)
  const [history, setHistory] = useState<Row | null>(null)
  const list = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: async () => {
      const { data, error } = await supabase.from('product_variants').select('id, sku, size, colour_name, stock_available, stock_damaged, low_stock_threshold, product_id, products!inner(name, price_paise, is_made_to_order, status)')
        .eq('is_active', true).neq('products.status', 'archived').order('product_id').order('sort_order').limit(2000)
      if (error) throw error
      return data as unknown as Row[]
    },
  })
  const rows = (list.data ?? []).filter((r) => !r.products.is_made_to_order && (!low || r.stock_available <= r.low_stock_threshold))
  const units = rows.reduce((n, r) => n + r.stock_available, 0)
  const retailValue = rows.reduce((n, r) => n + r.stock_available * r.products.price_paise, 0)

  return (
    <>
      <AdminHeader title="Stock" description="Every change is saved with a reason, so you can always see why a number changed. Sales and cancellations update stock automatically." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Stock views" className="flex border border-line bg-ivory">
          <button role="tab" type="button" aria-selected={!low} onClick={() => setParams({})} className={cn('h-10 px-4 text-sm', !low ? 'bg-wine-700 text-ivory' : 'hover:bg-sand')}>All sizes</button>
          <button role="tab" type="button" aria-selected={low} onClick={() => setParams({ low: '1' })} className={cn('h-10 px-4 text-sm', low ? 'bg-wine-700 text-ivory' : 'hover:bg-sand')}>Running low</button>
        </div>
        {list.isSuccess && <p className="ml-auto text-sm text-ink-muted">{units} pieces · {formatINR(retailValue)} at selling price</p>}
      </div>
      {list.isError ? <ErrorState message={friendlyError(list.error)} onRetry={() => list.refetch()} /> : list.isLoading ? <Skeleton className="h-64 w-full" /> : !rows.length ? (
        <p className="border border-dashed border-line bg-ivory p-10 text-center text-ink-muted">{low ? 'Nothing is running low.' : 'No ready-made stock yet. Add sizes when you add a blouse.'}</p>
      ) : (
        <div className="overflow-x-auto border border-line bg-ivory"><table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Stock by size</caption>
          <thead><tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted"><th scope="col" className="p-3">Blouse</th><th scope="col">Size</th><th scope="col">SKU</th><th scope="col" className="text-right">In stock</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="p-3"><Link to={`/admin/products/${r.product_id}`} className="font-medium hover:text-wine-700">{r.products.name}</Link></td>
              <td>{r.size}{r.colour_name ? ` · ${r.colour_name}` : ''}</td><td className="font-mono text-xs">{r.sku}</td>
              <td className="text-right">{r.stock_available === 0 ? <Badge tone="danger">Sold out</Badge> : r.stock_available <= r.low_stock_threshold ? <Badge tone="warning">{r.stock_available} left</Badge> : r.stock_available}</td>
              <td className="p-2 text-right"><div className="flex justify-end gap-1">
                <Button size="sm" variant="secondary" onClick={() => setAdjust(r)}>Change</Button>
                <button type="button" onClick={() => setHistory(r)} className="flex size-10 items-center justify-center hover:bg-sand" aria-label={`Stock history for ${r.products.name} size ${r.size}`}><History className="size-4" aria-hidden /></button></div></td>
            </tr>))}</tbody></table></div>
      )}
      {adjust && <AdjustSheet row={adjust} onClose={() => setAdjust(null)} onDone={() => { setAdjust(null); qc.invalidateQueries({ queryKey: ['admin-inventory'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }) }} />}
      {history && <HistorySheet row={history} onClose={() => setHistory(null)} />}
    </>
  )
}

function AdjustSheet({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number]['v']>('restock')
  const [amount, setAmount] = useState('')
  const [newCount, setNewCount] = useState(String(row.stock_available))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const r = REASONS.find((x) => x.v === reason)!
  const delta = reason === 'correction' ? Number(newCount) - row.stock_available : r.sign * Number(amount || 0)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!Number.isInteger(delta) || delta === 0) { toast.error(reason === 'correction' ? 'The new count is the same as now.' : 'Enter how many pieces.'); return }
    if (row.stock_available + delta < 0) { toast.error('Stock can’t go below zero.'); return }
    if (reason === 'correction' && !note.trim()) { toast.error('Please write why the count was corrected.'); return }
    setBusy(true)
    const { error } = await supabase.rpc('adjust_stock', { p_variant: row.id, p_delta: delta, p_reason: reason, p_note: note })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success(`${row.products.name} (${row.size}) now has ${row.stock_available + delta} in stock`); onDone()
  }
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()} title="Change stock">
      <form onSubmit={submit} className="flex flex-col gap-5 p-6">
        <p><strong>{row.products.name}</strong><br /><span className="text-sm text-ink-muted">Size {row.size} · {row.stock_available} in stock now</span></p>
        <SelectField label="What happened?" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)}>{REASONS.map((x) => <option key={x.v} value={x.v}>{x.label}</option>)}</SelectField>
        {reason === 'correction'
          ? <TextField label="Correct count" inputMode="numeric" value={newCount} onChange={(e) => setNewCount(e.target.value.replace(/\D/g, ''))} />
          : <TextField label={r.sign > 0 ? 'How many pieces to add?' : 'How many pieces to remove?'} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />}
        <TextField label="Note" optionalLabel={reason !== 'correction'} required={reason === 'correction'} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        <p className="text-sm" aria-live="polite">New stock will be <strong>{Math.max(0, row.stock_available + (Number.isFinite(delta) ? delta : 0))}</strong></p>
        <Button type="submit" loading={busy}>Save change</Button>
      </form>
    </Sheet>
  )
}

function HistorySheet({ row, onClose }: { row: Row; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['movements', row.id],
    queryFn: async () => { const { data, error } = await supabase.from('inventory_movements').select('*').eq('variant_id', row.id).order('created_at', { ascending: false }).limit(100); if (error) throw error; return data },
  })
  const label: Record<string, string> = { initial: 'Opening stock', restock: 'Restock', sale: 'Sold', order_cancelled: 'Order cancelled', return: 'Returned', damaged: 'Damaged', correction: 'Correction', exchange: 'Exchange' }
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()} title="Stock history">
      <div className="p-6"><p className="mb-4 text-sm"><strong>{row.products.name}</strong> · size {row.size}</p>
        {q.isLoading ? <Skeleton className="h-40" /> : !q.data?.length ? <p className="text-sm text-ink-muted">No changes recorded yet.</p> : (
          <ul className="divide-y divide-line text-sm">{q.data.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-3"><div><p className="font-medium">{label[m.reason] ?? m.reason}</p><p className="text-ink-muted">{formatDateTime(m.created_at)}{m.note ? ` · ${m.note}` : ''}</p></div>
              <span className={m.delta > 0 ? 'text-success' : 'text-danger'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span></li>))}</ul>)}
      </div>
    </Sheet>
  )
}
