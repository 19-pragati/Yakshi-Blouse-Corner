import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Lock, ShoppingBag, Store, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { useCart } from '@/lib/cart'
import { useAuth } from '@/lib/auth'
import { useSettings } from '@/lib/queries'
import { track } from '@/lib/analytics'
import { INDIAN_STATES, cn, formatINR, isValidIndianMobile, isValidPincode, newIdempotencyKey, normaliseMobile } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { PaymentMethod } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { SelectField, TextAreaField, TextField } from '@/components/ui/field'
import { EmptyState } from '@/components/ui/misc'

interface Form {
  name: string; phone: string; email: string; address_line1: string; address_line2: string; landmark: string
  city: string; district: string; state: string; pincode: string; address_type: 'home' | 'work' | 'other'; note: string
}
interface Preview { subtotal_paise: number; discount_paise: number; shipping_paise: number; cod_fee_paise: number; total_paise: number; eta_min_days: number | null; eta_max_days: number | null; coupon_code: string | null }

const DRAFT_KEY = 'ybc.checkout.draft'
const empty: Form = { name: '', phone: '', email: '', address_line1: '', address_line2: '', landmark: '', city: '', district: '', state: '', pincode: '', address_type: 'home', note: '' }

function validate(f: Form, mode: 'ship' | 'pickup'): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {}
  if (f.name.trim().length < 2) e.name = 'Please enter your full name.'
  if (!isValidIndianMobile(f.phone)) e.phone = 'Please enter a 10-digit Indian mobile number (starting with 6, 7, 8 or 9).'
  if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = 'This email doesn’t look right — please check it, or leave it empty.'
  if (mode === 'ship') {
    if (f.address_line1.trim().length < 2) e.address_line1 = 'Please enter your house / flat number and building.'
    if (f.city.trim().length < 2) e.city = 'Please enter your city or town.'
    if (!f.state) e.state = 'Please choose your state or union territory.'
    if (!isValidPincode(f.pincode)) e.pincode = 'Please enter a valid 6-digit PIN code.'
  }
  return e
}

export default function Checkout() {
  const navigate = useNavigate()
  const { active, subtotalPaise, clearActive } = useCart()
  const { user } = useAuth()
  const { data: settings } = useSettings()
  const [form, setForm] = useState<Form>(() => { try { return { ...empty, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') } } catch { return empty } })
  const [mode, setMode] = useState<'ship' | 'pickup'>('ship')
  const [method, setMethod] = useState<PaymentMethod>('cod')
  const [coupon, setCoupon] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const idemKey = useRef(newIdempotencyKey()) // same key for retries = no duplicate orders
  const errorSummary = useRef<HTMLDivElement>(null)

  useMeta({ title: 'Checkout', noindex: true })
  useEffect(() => { track('checkout_start') }, [])
  useEffect(() => { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form)) } catch { /* ignore */ } }, [form])
  useEffect(() => { if (user?.email && !form.email) setForm((f) => ({ ...f, email: user.email! })) }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  const codEnabled = settings?.['payments.cod_enabled'] !== false
  const upiEnabled = settings?.['payments.upi_enabled'] === true && Boolean(settings?.['payments.upi_id'])
  useEffect(() => {
    if (method === 'cod' && !codEnabled && upiEnabled) setMethod('upi_manual')
    if (method === 'upi_manual' && !upiEnabled && codEnabled) setMethod('cod')
    if (method === 'pickup_pay' && mode !== 'pickup') setMethod(codEnabled ? 'cod' : 'upi_manual')
  }, [codEnabled, upiEnabled, method, mode])

  const items = useMemo(() => active.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })), [active])
  const pinReady = mode === 'pickup' || isValidPincode(form.pincode)

  // Server-calculated totals (prices, stock, shipping, COD fee and coupon) — shown before placing the order.
  const preview = useQuery({
    queryKey: ['preview', items, mode, method, form.pincode, form.state, appliedCoupon, normaliseMobile(form.phone)],
    enabled: items.length > 0 && pinReady,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('preview_order', { p: {
        items, delivery_mode: mode, payment_method: method, coupon_code: appliedCoupon || null,
        customer: { pincode: mode === 'ship' ? form.pincode : '110001', state: form.state || 'Preview', ...(isValidIndianMobile(form.phone) ? { phone: normaliseMobile(form.phone) } : {}) },
      } })
      if (error) throw error
      return data as Preview
    },
  })

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }))
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    const errs = validate(form, mode)
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTimeout(() => errorSummary.current?.focus(), 0)
      return
    }
    if (preview.isError) { setSubmitError(friendlyError(preview.error)); return }
    setSubmitting(true)
    const { data, error } = await supabase.rpc('place_order', { p: {
      idempotency_key: idemKey.current, items, payment_method: method, delivery_mode: mode, coupon_code: appliedCoupon || null, note: form.note,
      customer: { ...form, phone: normaliseMobile(form.phone), ...(mode === 'pickup' ? { address_line1: 'Boutique pickup', city: 'Pickup', state: 'Pickup', pincode: '110001' } : {}) },
    } })
    setSubmitting(false)
    if (error) { setSubmitError(friendlyError(error)); toast.error(friendlyError(error)); return }
    const res = data as { order_number: string; guest_token?: string; duplicate: boolean }
    // Remember the private tracking token on this device so guests can come back to their order.
    try {
      const saved = JSON.parse(localStorage.getItem('ybc.orders') ?? '{}')
      if (res.guest_token) saved[res.order_number] = res.guest_token
      localStorage.setItem('ybc.orders', JSON.stringify(saved))
    } catch { /* ignore */ }
    track('purchase')
    clearActive()
    sessionStorage.removeItem(DRAFT_KEY)
    const token = res.guest_token ?? (JSON.parse(localStorage.getItem('ybc.orders') ?? '{}')[res.order_number] as string | undefined)
    navigate(`/order/${res.order_number}${token ? `?t=${token}` : ''}`, { replace: true, state: { justPlaced: true } })
  }

  if (active.length === 0) {
    return <div className="container-page py-20"><EmptyState icon={<ShoppingBag className="size-7" aria-hidden />} title="Your bag is empty" action={<Button asChild><Link to="/shop">Browse blouses</Link></Button>}><p>Add a blouse to your bag to check out.</p></EmptyState></div>
  }

  const errorList = Object.entries(errors).filter(([, v]) => v) as [keyof Form, string][]

  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-4xl text-wine-900 md:text-5xl">Checkout</h1>
      <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted"><Lock className="size-4" aria-hidden />Secure checkout. You can review everything before placing your order.{!user && <> Have an account? <Link to="/account?next=/checkout" className="text-wine-700 underline">Sign in</Link> (optional).</>}</p>

      <form onSubmit={placeOrder} noValidate className="mt-8 grid gap-10 lg:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-10">
          {errorList.length > 0 && (
            <div ref={errorSummary} tabIndex={-1} role="alert" className="border border-danger/40 bg-[#fbeeee] p-5 focus:outline-2 focus:outline-danger">
              <h2 className="font-sans text-base font-semibold text-danger">Please fix {errorList.length === 1 ? 'this' : `these ${errorList.length}`} before continuing:</h2>
              <ul className="mt-2 list-disc pl-5 text-sm">{errorList.map(([k, v]) => <li key={k}><a href={`#f-${k}`} className="underline">{v}</a></li>)}</ul>
            </div>
          )}

          <section aria-labelledby="contact-h">
            <h2 id="contact-h" className="mb-5 text-2xl text-wine-900">1. Your details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="f-name" label="Full name" required autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
              <TextField id="f-phone" label="Mobile number" required type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={set('phone')} error={errors.phone} hint="For delivery updates. We don’t send spam." />
              <TextField id="f-email" label="Email" type="email" optionalLabel autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} shellClassName="sm:col-span-2" hint="Optional — for your order confirmation." />
            </div>
          </section>

          <section aria-labelledby="delivery-h">
            <h2 id="delivery-h" className="mb-5 text-2xl text-wine-900">2. Delivery</h2>
            <fieldset className="mb-6 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Delivery option</legend>
              {([['ship', Truck, 'Home delivery', 'Delivered to your address'], ['pickup', Store, 'Pick up at boutique', 'Collect from our store — no shipping charge']] as const).map(([v, Icon, title, desc]) => (
                <label key={v} className={cn('flex cursor-pointer items-start gap-3 border p-4 transition', mode === v ? 'border-wine-700 bg-wine-50' : 'border-line hover:border-wine-700')}>
                  <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="mt-1 size-5 accent-wine-700" />
                  <span><span className="flex items-center gap-2 font-medium"><Icon className="size-4" aria-hidden />{title}</span><span className="text-sm text-ink-muted">{desc}</span></span>
                </label>
              ))}
            </fieldset>
            {mode === 'ship' && (
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField id="f-address_line1" label="House / flat no., building" required autoComplete="address-line1" value={form.address_line1} onChange={set('address_line1')} error={errors.address_line1} shellClassName="sm:col-span-2" />
                <TextField id="f-address_line2" label="Street, area, locality" optionalLabel autoComplete="address-line2" value={form.address_line2} onChange={set('address_line2')} shellClassName="sm:col-span-2" />
                <TextField id="f-landmark" label="Landmark" optionalLabel value={form.landmark} onChange={set('landmark')} hint="e.g. Near Shiv Mandir" />
                <TextField id="f-pincode" label="PIN code" required inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} onChange={(e) => { e.target.value = e.target.value.replace(/\D/g, ''); set('pincode')(e) }} error={errors.pincode} />
                <TextField id="f-city" label="City / town" required autoComplete="address-level2" value={form.city} onChange={set('city')} error={errors.city} />
                <TextField id="f-district" label="District" optionalLabel value={form.district} onChange={set('district')} />
                <SelectField id="f-state" label="State / Union Territory" required autoComplete="address-level1" value={form.state} onChange={set('state')} error={errors.state} shellClassName="sm:col-span-2">
                  <option value="">Choose…</option>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </SelectField>
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-sm font-medium">Address type</legend>
                  <div className="flex gap-2">{(['home', 'work', 'other'] as const).map((tpe) => (
                    <label key={tpe} className={cn('flex h-11 cursor-pointer items-center border px-4 text-sm capitalize', form.address_type === tpe ? 'border-wine-700 bg-wine-50' : 'border-line')}>
                      <input type="radio" name="atype" className="sr-only" checked={form.address_type === tpe} onChange={() => setForm((f) => ({ ...f, address_type: tpe }))} />{tpe}
                    </label>))}</div>
                </fieldset>
              </div>
            )}
            {mode === 'pickup' && (
              <p className="border border-line bg-sand/50 p-4 text-sm">We’ll message you when your order is ready to collect{settings?.['store.address'] ? <> from <strong>{settings['store.address'] as string}</strong></> : ''}. Please bring your order number.</p>
            )}
          </section>

          <section aria-labelledby="pay-h">
            <h2 id="pay-h" className="mb-5 text-2xl text-wine-900">3. Payment</h2>
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Payment method</legend>
              {codEnabled && mode === 'ship' && (
                <PayOption value="cod" current={method} onChange={setMethod} title="Cash on Delivery" desc={`Pay in cash or UPI to the courier when your order arrives.${preview.data?.cod_fee_paise ? ` A ${formatINR(preview.data.cod_fee_paise)} COD charge applies.` : ''}`} />
              )}
              {upiEnabled && (
                <PayOption value="upi_manual" current={method} onChange={setMethod} title="Pay by UPI (Google Pay, PhonePe, Paytm…)" desc="After placing the order you’ll see our UPI ID and QR code. We confirm your order once we’ve verified the payment." />
              )}
              {mode === 'pickup' && <PayOption value="pickup_pay" current={method} onChange={setMethod} title="Pay at the boutique" desc="Pay when you collect your order." />}
              {!codEnabled && !upiEnabled && mode === 'ship' && <p className="text-danger">Online orders are paused right now. Please contact us on WhatsApp.</p>}
            </fieldset>
            <p className="mt-3 text-xs text-ink-muted">We will never ask for your UPI PIN, card PIN, CVV or banking password.</p>
          </section>

          <TextAreaField label="Order note" optionalLabel value={form.note} onChange={set('note')} maxLength={500} hint="Anything we should know — e.g. preferred delivery time." />
        </div>

        <aside aria-labelledby="summary-h" className="lg:sticky lg:top-28 lg:self-start">
          <div className="border border-line bg-white/60 p-6">
            <h2 id="summary-h" className="text-2xl text-wine-900">Order summary</h2>
            <ul className="mt-4 divide-y divide-line">
              {active.map((l) => (
                <li key={l.variantId} className="flex gap-3 py-3">
                  <div className="relative h-20 w-16 shrink-0 bg-sand">{l.image && <img src={catalogueUrl(l.image)} alt="" className="h-full w-full object-cover" />}
                    <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-wine-700 text-xs text-ivory" aria-label={`Quantity ${l.quantity}`}>{l.quantity}</span></div>
                  <div className="min-w-0 flex-1 text-sm"><p className="font-medium">{l.name}</p><p className="text-ink-muted">Size {l.size}{l.colour ? ` · ${l.colour}` : ''}</p></div>
                  <p className="text-sm">{formatINR(l.unitPricePaise * l.quantity)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <label htmlFor="coupon" className="sr-only">Coupon code</label>
              <input id="coupon" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Coupon code" className="h-11 min-w-0 flex-1 border border-line bg-white px-3 text-sm uppercase focus:border-wine-700" />
              {appliedCoupon ? <Button type="button" variant="secondary" size="sm" className="h-11" onClick={() => { setAppliedCoupon(''); setCoupon('') }}>Remove</Button>
                : <Button type="button" variant="secondary" size="sm" className="h-11" onClick={() => setAppliedCoupon(coupon)} disabled={!coupon}>Apply</Button>}
            </div>

            <div aria-live="polite" className="mt-5">
              {!pinReady ? <p className="text-sm text-ink-muted">Enter your PIN code to see shipping charges and the final total.</p>
                : preview.isLoading ? <p className="text-sm text-ink-muted">Calculating your total…</p>
                  : preview.isError ? (
                    <div role="alert" className="border border-danger/30 bg-[#fbeeee] p-3 text-sm text-danger">{friendlyError(preview.error)}
                      {appliedCoupon && /coupon/i.test((preview.error as Error).message) && <button type="button" className="ml-2 underline" onClick={() => { setAppliedCoupon(''); setCoupon('') }}>Remove coupon</button>}</div>
                  ) : preview.data && (
                    <dl className="flex flex-col gap-2 text-sm">
                      <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd>{formatINR(preview.data.subtotal_paise)}</dd></div>
                      {preview.data.discount_paise > 0 && <div className="flex justify-between text-success"><dt>Coupon {preview.data.coupon_code}</dt><dd>−{formatINR(preview.data.discount_paise)}</dd></div>}
                      <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd>{mode === 'pickup' ? 'Pickup — free' : preview.data.shipping_paise ? formatINR(preview.data.shipping_paise) : 'Free'}</dd></div>
                      {preview.data.cod_fee_paise > 0 && <div className="flex justify-between"><dt className="text-ink-muted">Cash on Delivery charge</dt><dd>{formatINR(preview.data.cod_fee_paise)}</dd></div>}
                      <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3"><dt className="font-medium">Total to pay</dt><dd className="text-2xl font-semibold">{formatINR(preview.data.total_paise)}</dd></div>
                      <p className="text-xs text-ink-muted">Prices include applicable taxes.{mode === 'ship' && preview.data.eta_min_days != null ? ` Estimated delivery ${preview.data.eta_min_days}–${preview.data.eta_max_days} days after dispatch.` : ''}</p>
                    </dl>
                  )}
              {preview.isSuccess && preview.data.subtotal_paise !== subtotalPaise && <p className="mt-2 text-xs text-warning">Some prices have changed since you added items. The total above is the current price.</p>}
            </div>

            {submitError && <p role="alert" className="mt-4 border border-danger/30 bg-[#fbeeee] p-3 text-sm text-danger">{submitError}</p>}
            <Button type="submit" size="lg" className="mt-6 w-full" loading={submitting} disabled={!preview.isSuccess && pinReady}>
              {method === 'upi_manual' ? 'Place order & pay by UPI' : 'Place order'}{preview.data ? ` · ${formatINR(preview.data.total_paise)}` : ''}
            </Button>
            <p className="mt-3 text-center text-xs text-ink-muted">By placing your order you agree to our <Link to="/page/terms" className="underline">terms</Link> and <Link to="/page/return-policy" className="underline">return policy</Link>.</p>
          </div>
        </aside>
      </form>
    </div>
  )
}

function PayOption({ value, current, onChange, title, desc }: { value: PaymentMethod; current: PaymentMethod; onChange: (v: PaymentMethod) => void; title: string; desc: string }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 border p-4 transition', current === value ? 'border-wine-700 bg-wine-50' : 'border-line hover:border-wine-700')}>
      <input type="radio" name="payment" value={value} checked={current === value} onChange={() => onChange(value)} className="mt-1 size-5 accent-wine-700" />
      <span><span className="block font-medium">{title}</span><span className="text-sm text-ink-muted">{desc}</span></span>
    </label>
  )
}
