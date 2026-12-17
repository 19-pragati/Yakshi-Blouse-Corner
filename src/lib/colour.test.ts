import { deltaE, hexToRgb, matchPercent, rgbToHex, sampleColour } from './colour'

describe('colour matching', () => {
  it('treats identical colours as a perfect match', () => {
    expect(deltaE([114, 47, 55], [114, 47, 55])).toBe(0)
    expect(matchPercent(0)).toBe(100)
  })
  it('ranks maroon closer to red than to green', () => {
    const maroon = hexToRgb('#722F37')!
    expect(deltaE(maroon, hexToRgb('#A3242F')!)).toBeLessThan(deltaE(maroon, hexToRgb('#2F6B3A')!))
  })
  it('round-trips hex', () => { expect(rgbToHex(hexToRgb('#c5a059')!)).toBe('#c5a059') })
  it('samples an area and ignores white highlights', () => {
    const w = 4, h = 4, data = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) data.set(i === 5 ? [255, 255, 255, 255] : [200, 10, 20, 255], i * 4)
    const c = sampleColour(data, w, h, 2, 2, 3)!
    expect(Math.round(c[0])).toBe(200)
  })
})
