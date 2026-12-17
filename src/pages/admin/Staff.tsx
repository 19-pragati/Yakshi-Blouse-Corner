import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import type { StaffRole } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { SelectField, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { AdminHeader, Panel } from './AdminApp'

const ROLES: { v: StaffRole; label: string; desc: string }[] = [
  { v: 'owner', label: 'Owner', desc: 'Everything, including settings, policies and staff access.' },
  { v: 'product_manager', label: 'Product manager', desc: 'Add and edit blouses, photos, stock, categories and banners.' },
  { v: 'order_manager', label: 'Order manager', desc: 'Confirm, ship and cancel orders; verify UPI payments; adjust stock.' },
  { v: 'support', label: 'Customer support', desc: 'View orders and customers to answer questions. Cannot change orders.' },
]

export default function Staff() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRole>('order_manager')
  const [busy, setBusy] = useState(false)
  const q = useQuery({ queryKey: ['admin-staff'], queryFn: async () => { const { data, error } = await supabase.rpc('admin_list_staff'); if (error) throw error; return data as { user_id: string; email: string; full_name: string | null; roles: StaffRole[] }[] } })
  async function change(e: string, r: StaffRole, grant: boolean) {
    if (!grant && !confirm(`Remove “${ROLES.find((x) => x.v === r)?.label}” access from ${e}?`)) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_set_staff_role', { p_email: e, p_role: r, p_grant: grant })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success(grant ? 'Access given' : 'Access removed'); setEmail(''); qc.invalidateQueries({ queryKey: ['admin-staff'] })
  }
  return (
    <>
      <AdminHeader title="Staff access" description="Give helpers only the access they need. They first create a normal account on the shop with their email; then add them here." />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="People with access">
          {q.isLoading ? <Skeleton className="h-32" /> : q.isError ? <p className="text-sm text-danger">{friendlyError(q.error)}</p> : (
            <ul className="divide-y divide-line">{q.data?.map((s) => (
              <li key={s.user_id} className="flex flex-wrap items-center gap-2 py-3">
                <span className="mr-auto"><span className="font-medium">{s.full_name || s.email}</span>{s.full_name && <span className="block text-sm text-ink-muted">{s.email}</span>}</span>
                {s.roles.map((r) => (
                  <span key={r} className="inline-flex items-center gap-1"><Badge tone={r === 'owner' ? 'wine' : 'neutral'}>{ROLES.find((x) => x.v === r)?.label}</Badge>
                    {!(r === 'owner' && s.user_id === user?.id) && <button type="button" onClick={() => change(s.email, r, false)} disabled={busy} className="text-xs text-danger underline" aria-label={`Remove ${r} access from ${s.email}`}>remove</button>}</span>
                ))}
              </li>))}</ul>
          )}
        </Panel>
        <Panel title="Give access">
          <form onSubmit={(e) => { e.preventDefault(); change(email, role, true) }} className="flex flex-col gap-4">
            <TextField label="Their email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <SelectField label="Access level" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} hint={ROLES.find((r) => r.v === role)?.desc}>
              {ROLES.map((r) => <option key={r.v} value={r.v}>{r.label}</option>)}</SelectField>
            <Button type="submit" loading={busy} disabled={!email}>Give access</Button>
          </form>
        </Panel>
      </div>
    </>
  )
}
