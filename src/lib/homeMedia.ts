import { useSettings } from './queries'
import { catalogueUrl } from './supabase'
import { asset } from './asset'

/**
 * Homepage picture slots. Each slot can be replaced by the owner in
 * Admin → Shop settings → Homepage pictures (stored in settings key `home.media`).
 * Until then a clearly-labelled TEMPORARY stock photo (Pexels licence, see public/temp-photos/SOURCES.json) is shown.
 */
export interface MediaItem { src: string; alt: string }

export const MEDIA_SLOTS = {
  hero_bridal: { label: 'Hero slide 1 — Bridal (portrait)', src: '/temp-photos/bridal-red-editorial.webp', alt: 'Woman in a red embroidered V-neck blouse with an ivory embellished saree' },
  hero_bridal_detail: { label: 'Hero slide 1 — close-up', src: '/temp-photos/bridal-embroidery-detail-sm.webp', alt: 'Close-up of a red blouse with gold embroidered borders' },
  hero_designer: { label: 'Hero slide 2 — Designer backs (portrait)', src: '/temp-photos/hero-lace-back.webp', alt: 'Woman in a green brocade blouse with a lace-up back, worn with a white and gold saree' },
  hero_designer_detail: { label: 'Hero slide 2 — close-up', src: '/temp-photos/designer-floral-print-sm.webp', alt: 'Floral-print long-sleeve blouse with a teal saree' },
  hero_festive: { label: 'Hero slide 3 — Festive (portrait)', src: '/temp-photos/festive-yellow-silk.webp', alt: 'Woman in a yellow silk saree with a green blouse embroidered in gold swirls' },
  hero_festive_detail: { label: 'Hero slide 3 — close-up', src: '/temp-photos/festive-pink-silk-sm.webp', alt: 'Pink silk saree with a green elbow-sleeve blouse' },
  cat_bridal: { label: 'Category — Bridal', src: '/temp-photos/visit-red-silk.webp', alt: 'Smiling woman in a black blouse with a red silk saree and gold jewellery' },
  cat_festive: { label: 'Category — Festive', src: '/temp-photos/festive-pink-silk.webp', alt: 'Green blouse with a pink silk festive saree' },
  cat_party: { label: 'Category — Party wear', src: '/temp-photos/party-red-vneck.webp', alt: 'Red V-neck blouse styled with silver jewellery' },
  cat_everyday: { label: 'Category — Everyday', src: '/temp-photos/everyday-kerala-red.webp', alt: 'Red cotton blouse with a white and gold saree' },
  cat_designer: { label: 'Category — Designer backs', src: '/temp-photos/hero-lace-back.webp', alt: 'Lace-up back of a green brocade blouse' },
  bridal_feature: { label: 'Bridal section — main', src: '/temp-photos/bridal-red-editorial.webp', alt: 'Bride-style look: red embroidered blouse with an ivory saree' },
  bridal_detail: { label: 'Bridal section — close-up', src: '/temp-photos/bridal-embroidery-detail.webp', alt: 'Close-up of gold embroidery on a red blouse' },
  custom_stitching: { label: 'Custom stitching section', src: '/temp-photos/custom-measuring-tape.webp', alt: 'Tailor’s measuring tape beside a sewing machine' },
  visit_boutique: { label: 'Visit Boutique section', src: '/temp-photos/festive-pink-silk.webp', alt: 'Woman in a pink silk saree with a green blouse' },
  photo_search: { label: 'Search by photo section', src: '/temp-photos/designer-floral-print.webp', alt: 'Floral-print blouse used as a search example' },
} as const

export type MediaSlot = keyof typeof MEDIA_SLOTS

export const isTemporary = (src?: string | null) => Boolean(src?.includes('temp-photos/'))

export function useHomeMedia() {
  const { data } = useSettings()
  const custom = (data?.['home.media'] as Partial<Record<MediaSlot, MediaItem>> | undefined) ?? {}
  return (slot: MediaSlot): MediaItem => {
    const c = custom[slot]
    if (c?.src) return { src: catalogueUrl(c.src)!, alt: c.alt || MEDIA_SLOTS[slot].alt }
    return { src: asset(MEDIA_SLOTS[slot].src), alt: MEDIA_SLOTS[slot].alt }
  }
}
