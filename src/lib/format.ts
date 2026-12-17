import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Money is stored as integer paise everywhere. */
export function formatINR(paise: number | null | undefined, exact = false): string {
  if (paise == null) return ''
  return paise % 100 === 0 && !exact ? inr.format(paise / 100) : inrPaise.format(paise / 100)
}

export function rupeesToPaise(value: string | number): number {
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[₹,\s]/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) : NaN
}

export function discountPercent(price: number, compareAt?: number | null): number | null {
  if (!compareAt || compareAt <= price) return null
  return Math.round(((compareAt - price) / compareAt) * 100)
}

export function slugify(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
}

export function skuFrom(name: string, size: string, colour?: string | null): string {
  const base = name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean).map((w) => w.slice(0, 3)).join('').slice(0, 9) || 'YBC'
  const col = (colour ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)
  const sz = size.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase()
  return ['YBC', base, col, sz, rand].filter(Boolean).join('-').slice(0, 40)
}

export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...opts })
}

export function formatDateTime(iso: string | null | undefined) {
  return formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export const isValidPincode = (v: string) => /^[1-9][0-9]{5}$/.test(v.trim())
export const isValidIndianMobile = (v: string) => /^[6-9][0-9]{9}$/.test(v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''))
export const normaliseMobile = (v: string) => v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '')

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
] as const

export function whatsappLink(number: string | null | undefined, text: string): string | null {
  if (!number) return null
  const digits = number.replace(/\D/g, '')
  const full = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID().replace(/-/g, '')
}
