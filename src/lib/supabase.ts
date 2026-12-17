import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)

// The publishable key is public by design; all data protection is enforced by
// Row Level Security and SECURITY DEFINER functions in the database.
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

// Preview builds (no database access) draw clearly-marked test garments instead of loading storage images.
let previewImage: (p: string) => string = (p) => p
export function setPreviewImage(fn: (p: string) => string) { previewImage = fn }

const CATALOGUE_BASE = `${url}/storage/v1/object/public/catalogue/`

/** Public URL for a catalogue image path, optionally resized by the browser via width hint. */
export function catalogueUrl(path?: string | null): string | undefined {
  if (!path) return undefined
  if (/^(https?:|data:|blob:)/.test(path) || path.startsWith('/') || path.startsWith('./')) return path // absolute URL or a file shipped with the site
  if (import.meta.env.VITE_PREVIEW === '1') return previewImage(path)
  return CATALOGUE_BASE + path.split('/').map(encodeURIComponent).join('/')
}

/** Turn a Postgres / PostgREST error into a sentence a shopper can act on. */
export function friendlyError(err: unknown): string {
  const msg = (err as { message?: string })?.message ?? ''
  if (!navigator.onLine) return 'You seem to be offline. Please check your internet connection and try again.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'We could not reach our server. Please check your connection and try again.'
  if (/JWT expired|session/i.test(msg)) return 'Your session has expired. Please sign in again.'
  if (/not authorised|permission denied|42501/i.test(msg)) return 'You do not have permission to do this.'
  if (/duplicate key.*slug/i.test(msg)) return 'That web address (slug) is already used by another item. Please change it.'
  if (/duplicate key.*sku/i.test(msg)) return 'That SKU is already used. Please choose a different one.'
  // Messages raised by our own database functions are already written for people.
  if (msg && msg.length < 200 && !/syntax|column|relation|violates/i.test(msg)) return msg
  return 'Something went wrong. Please try again, or message us on WhatsApp if it keeps happening.'
}
