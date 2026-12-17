// In-browser image preparation for uploads: fixes orientation, resizes, converts to WebP and
// creates a thumbnail, so phone photos (often 4–8 MB) become ~150–300 KB before they leave the device.

export interface PreparedImage { full: Blob; thumb: Blob; width: number; height: number; dominantHex: string }

const MAX_INPUT = 25 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif']

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED.includes(file.type) && !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name)) return `${file.name}: please choose a JPG, PNG or WebP photo.`
  if (file.size > MAX_INPUT) return `${file.name} is larger than 25 MB. Please choose a smaller photo.`
  return null
}

async function decode(file: Blob): Promise<ImageBitmap> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch { throw new Error('This photo format could not be opened in your browser. On iPhone, set Camera → Formats → “Most Compatible”, or share the photo as JPG.') }
}

function draw(bmp: ImageBitmap, maxSide: number, rotate = 0): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale); const h = Math.round(bmp.height * scale)
  const swap = rotate % 180 !== 0
  const c = document.createElement('canvas')
  c.width = swap ? h : w; c.height = swap ? w : h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(c.width / 2, c.height / 2)
  ctx.rotate((rotate * Math.PI) / 180)
  ctx.drawImage(bmp, -w / 2, -h / 2, w, h)
  return c
}

const toBlob = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process image'))), 'image/webp', q))

/** Average colour of the central area — used for colour-based "similar designs". */
function dominant(c: HTMLCanvasElement): string {
  const s = document.createElement('canvas'); s.width = 24; s.height = 24
  const ctx = s.getContext('2d')!
  ctx.drawImage(c, c.width * 0.25, c.height * 0.25, c.width * 0.5, c.height * 0.5, 0, 0, 24, 24)
  const d = ctx.getImageData(0, 0, 24, 24).data
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < d.length; i += 4) { const lum = d[i] + d[i + 1] + d[i + 2]; if (lum > 720 || lum < 30) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  if (!n) return '#888888'
  const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

export async function prepareImage(file: Blob, rotate = 0): Promise<PreparedImage> {
  const bmp = await decode(file)
  const full = draw(bmp, 1600, rotate)
  const thumb = draw(bmp, 480, rotate)
  bmp.close()
  return { full: await toBlob(full, 0.82), thumb: await toBlob(thumb, 0.78), width: full.width, height: full.height, dominantHex: dominant(full) }
}
