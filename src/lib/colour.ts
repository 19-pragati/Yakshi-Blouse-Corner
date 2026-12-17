// Colour maths for photo search: compare colours the way people see them (CIE Lab, ΔE 2000-lite via CIE94).
export type RGB = [number, number, number]

export function hexToRgb(hex: string): RGB | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null
}
export const rgbToHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

export function rgbToLab([r, g, b]: RGB): [number, number, number] {
  const lin = (c: number) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92 }
  const [R, G, B] = [lin(r), lin(g), lin(b)]
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

/** CIE94 colour difference: ~0 identical, <10 very close, >40 clearly different. */
export function deltaE(a: RGB, b: RGB): number {
  const [L1, a1, b1] = rgbToLab(a); const [L2, a2, b2] = rgbToLab(b)
  const C1 = Math.hypot(a1, b1); const C2 = Math.hypot(a2, b2)
  const dL = L1 - L2; const dC = C1 - C2
  const dH2 = Math.max(0, (a1 - a2) ** 2 + (b1 - b2) ** 2 - dC ** 2)
  return Math.sqrt(dL ** 2 + (dC / (1 + 0.045 * C1)) ** 2 + dH2 / (1 + 0.015 * C1) ** 2)
}

/** Average colour of a circular area, ignoring near-white highlights and deep shadows. */
export function sampleColour(data: Uint8ClampedArray, width: number, height: number, cx: number, cy: number, radius: number): RGB | null {
  let r = 0, g = 0, b = 0, n = 0
  for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(height, cy + radius); y++) {
    for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(width, cx + radius); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue
      const i = (y * width + x) * 4
      const sum = data[i] + data[i + 1] + data[i + 2]
      if (sum > 735 || sum < 24) continue
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++
    }
  }
  return n ? [r / n, g / n, b / n] : null
}

export const matchPercent = (d: number) => Math.max(0, Math.min(100, Math.round(100 - d * 2)))
