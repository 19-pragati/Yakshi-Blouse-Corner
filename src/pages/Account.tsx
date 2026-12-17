import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LogOut, Package } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { usePrefs } from '@/lib/preferences'
import { cn, formatDate, formatINR, isValidIndianMobile, normaliseMobile } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Order } from '@/lib/types'
import { STATUS_LABEL } from '@/components/shop/OrderTimeline'
import { Button } from '@/components/ui/button'
import { Checkbox, TextField } from '@/components/ui/field'
import { Badge, Ornament } from '@/components/ui/misc'
import { PageLoader } from '@/components/layout/PageLoader'

export function AuthForm({ next = '/account', staff = false }: { next?: string; staff?: boolean }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setMsg({ tone: 'error', text: 'Please enter a valid email address.' }); return }
    if (mode !== 'reset' && password.length < 8) { setMsg({ tone: 'error', text: 'Your password needs at least 8 characters.' }); return }
    setBusy(true)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw new Error(/invalid/i.test(error.message) ? 'That email and password don’t match. Please try again or reset your password.' : /confirm/i.test(error.message) ? 'Please confirm your email first — check your inbox for our link.' : error.message)
        navigate(next, { replace: true })
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/account` } })
        if (error) throw error
        if (data.session) navigate(next, { replace: true })
        else setMsg({ tone: 'ok', text: 'Almost done! We’ve emailed you a confirmation link. Please open it to activate your account.' })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/account/reset` })
        if (error) throw error
        setMsg({ tone: 'ok', text: 'If an account exists for this email, we’ve sent a link to set a new password.' })
      }
    } catch (err) { setMsg({ tone: 'error', text: friendlyError(err) }) }
    setBusy(false)
  }

  return (
    <div className="mx-auto w-full max-w-md">
      {!staff && (
        <div role="tablist" aria-label="Account" className="mb-8 grid grid-cols-2 border-b border-line">
          {(['signin', 'signup'] as const).map((m) => (
            <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => { setMode(m); setMsg(null) }}
              className={cn('h-12 text-sm font-medium uppercase tracking-[0.14em]', mode === m ? 'border-b-2 border-wine-700 text-wine-700' : 'text-ink-muted')}>{m === 'signin' ? 'Sign in' : 'Create account'}</button>
          ))}
        </div>
      )}
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {mode === 'signup' && <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
        <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        {mode !== 'reset' && <TextField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} hint={mode === 'signup' ? 'At least 8 characters.' : undefined} />}
        <div aria-live="polite">{msg && <p role={msg.tone === 'error' ? 'alert' : 'status'} className={cn('border p-3 text-sm', msg.tone === 'error' ? 'border-danger/30 bg-[#fbeeee] text-danger' : 'border-success/30 bg-[#e9f3ea] text-success')}>{msg.text}</p>}</div>
        <Button type="submit" size="lg" loading={busy}>{mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}</Button>
        <button type="button" className="text-sm text-wine-700 underline underline-offset-4" onClick={() => { setMode(mode === 'reset' ? 'signin' : 'reset'); setMsg(null) }}>
          {mode === 'reset' ? 'Back to sign in' : 'Forgot your password?'}
        </button>
      </form>
    </div>
  )
}

export function ResetPassword() {
  const navigate = useNavigate()
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  useMeta({ title: 'Set a new password', noindex: true })
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pw.length < 8) { toast.error('Your password needs at least 8 characters.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success('Password updated.'); navigate('/account')
  }
  return (
    <div className="container-page max-w-md py-16">
      <h1 className="mb-8 text-4xl text-wine-900">Set a new password</h1>
      <form onSubmit={submit} className="flex flex-col gap-5"><TextField label="New password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" hint="At least 8 characters." /><Button type="submit" loading={busy}>Save password</Button></form>
    </div>
  )
}

function Profile() {
  const { user } = useAuth()
  const { set: setPrefs } = usePrefs()
  const qc = useQueryClient()
  const profile = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => { const { data, error } = await supabase.from('profiles').select('*').eq('id', user!.id).single(); if (error) throw error; return data },
  })
  const [form, setForm] = useState({ full_name: '', phone: '', preferred_language: 'en', newsletter_opt_in: false })
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (profile.data) setForm({ full_name: profile.data.full_name ?? '', phone: profile.data.phone ?? '', preferred_language: profile.data.preferred_language, newsletter_opt_in: profile.data.newsletter_opt_in }) }, [profile.data])
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (form.phone && !isValidIndianMobile(form.phone)) { toast.error('Please enter a valid 10-digit mobile number.'); return }
    setBusy(true)
    const { error } = await supabase.from('profiles').update({ ...form, phone: form.phone ? normaliseMobile(form.phone) : null }).eq('id', user!.id)
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    setPrefs({ lang: form.preferred_language as 'en' | 'hi' })
    qc.invalidateQueries({ queryKey: ['profile'] }); toast.success('Profile saved')
  }
  async function requestDeletion() {
    if (!confirm('Request deletion of your account? Our team will remove your personal data, except order records we must keep by law.')) return
    const { error } = await supabase.from('profiles').update({ deletion_requested_at: new Date().toISOString() }).eq('id', user!.id)
    if (error) toast.error(friendlyError(error)); else { toast.success('Deletion requested. We’ll confirm by email.'); qc.invalidateQueries({ queryKey: ['profile'] }) }
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <TextField label="Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" />
      <TextField label="Email" value={user?.email ?? ''} readOnly disabled hint="Contact us to change your email." />
      <TextField label="Mobile number" type="tel" optionalLabel value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel-national" />
      <fieldset><legend className="mb-2 text-sm font-medium">Language</legend><div className="flex gap-2">{([['en', 'English'], ['hi', 'हिन्दी']] as const).map(([v, l]) => (
        <label key={v} className={cn('flex h-11 cursor-pointer items-center border px-4 text-sm', form.preferred_language === v ? 'border-wine-700 bg-wine-50' : 'border-line')}><input type="radio" className="sr-only" checked={form.preferred_language === v} onChange={() => setForm({ ...form, preferred_language: v })} />{l}</label>))}</div></fieldset>
      <Checkbox label="Email me about new collections and offers" description="You can change this any time." checked={form.newsletter_opt_in} onChange={(e) => setForm({ ...form, newsletter_opt_in: e.target.checked })} />
      <Button type="submit" loading={busy} className="self-start">Save changes</Button>
      <div className="mt-6 border-t border-line pt-6">
        <h3 className="font-sans text-sm font-semibold">Privacy</h3>
        {profile.data?.deletion_requested_at ? <p className="mt-2 text-sm text-ink-muted">Account deletion requested on {formatDate(profile.data.deletion_requested_at)}.</p>
          : <button type="button" onClick={requestDeletion} className="mt-2 text-sm text-danger underline underline-offset-4">Request account deletion</button>}
      </div>
    </form>
  )
}

function Orders() {
  const { user } = useAuth()
  const q = useQuery({
    queryKey: ['my-orders', user?.id],
    queryFn: async () => { const { data, error } = await supabase.from('orders').select('id, order_number, status, total_paise, created_at, payment_method').order('created_at', { ascending: false }).limit(50); if (error) throw error; return data as Pick<Order, 'id' | 'order_number' | 'status' | 'total_paise' | 'created_at' | 'payment_method'>[] },
  })
  if (q.isLoading) return <p className="text-ink-muted">Loading your orders…</p>
  if (!q.data?.length) return <div className="text-center"><Package className="mx-auto size-10 text-gold-ink" aria-hidden /><p className="mt-3 text-ink-muted">No orders yet. Orders placed while signed in appear here.</p><Button asChild className="mt-4"><Link to="/shop">Start shopping</Link></Button></div>
  return (
    <ul className="divide-y divide-line border-y border-line">
      {q.data.map((o) => (
        <li key={o.id}><Link to={`/order/${o.order_number}`} className="flex flex-wrap items-center gap-4 py-4 hover:bg-sand/50">
          <span className="font-medium">{o.order_number}</span><span className="text-sm text-ink-muted">{formatDate(o.created_at)}</span>
          <Badge tone={o.status === 'delivered' ? 'success' : o.status === 'cancelled' ? 'danger' : 'neutral'}>{STATUS_LABEL[o.status]}</Badge>
          <span className="ml-auto font-medium">{formatINR(o.total_paise)}</span></Link></li>
      ))}
    </ul>
  )
}

export default function Account() {
  const { user, loading, signOut, isStaff } = useAuth()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'orders' | 'profile'>('orders')
  useMeta({ title: user ? 'My account' : 'Sign in', noindex: true })
  if (loading) return <PageLoader />
  if (!user) return (
    <div className="container-page py-14 md:py-20">
      <div className="mb-10 text-center"><h1 className="text-4xl text-wine-900 md:text-5xl">Welcome</h1><Ornament className="mx-auto mt-3" /><p className="mt-3 text-ink-muted">Sign in to track orders and keep your wishlist on every device. You can also check out as a guest.</p></div>
      <AuthForm next={params.get('next') ?? '/account'} />
    </div>
  )
  return (
    <div className="container-page max-w-4xl py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">My account</p><h1 className="mt-2 text-4xl text-wine-900">Hello{user.user_metadata?.full_name ? `, ${String(user.user_metadata.full_name).split(' ')[0]}` : ''}</h1></div>
        <div className="flex gap-2">{isStaff && <Button asChild variant="gold" size="sm"><Link to="/admin">Boutique admin</Link></Button>}<Button variant="secondary" size="sm" onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button></div>
      </div>
      <div role="tablist" aria-label="Account sections" className="mt-8 flex gap-6 border-b border-line">
        {(['orders', 'profile'] as const).map((tb) => <button key={tb} role="tab" type="button" aria-selected={tab === tb} aria-controls={`panel-${tb}`} id={`tab-${tb}`} onClick={() => setTab(tb)} className={cn('-mb-px h-12 border-b-2 text-sm font-medium uppercase tracking-[0.14em]', tab === tb ? 'border-wine-700 text-wine-700' : 'border-transparent text-ink-muted')}>{tb === 'orders' ? 'Orders' : 'Profile & privacy'}</button>)}
        <Link to="/wishlist" className="flex h-12 items-center text-sm font-medium uppercase tracking-[0.14em] text-ink-muted hover:text-wine-700">Wishlist</Link>
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-8">{tab === 'orders' ? <Orders /> : <Profile />}</div>
    </div>
  )
}
