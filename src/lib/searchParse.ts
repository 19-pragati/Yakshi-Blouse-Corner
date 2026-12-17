// Turns a free-text or spoken query ("red bridal blouse under 2000", "mujhe green colour ka silk blouse chahiye")
// into structured filters plus the remaining keywords for full-text search.

const COLOURS: Record<string, string> = {
  red: 'red', laal: 'red', lal: 'red', लाल: 'red', maroon: 'maroon', mehroon: 'maroon', wine: 'maroon',
  green: 'green', hara: 'green', hari: 'green', हरा: 'green', हरी: 'green',
  blue: 'blue', neela: 'blue', neeli: 'blue', नीला: 'blue', नीली: 'blue', navy: 'blue',
  yellow: 'yellow', peela: 'yellow', peeli: 'yellow', पीला: 'yellow', पीली: 'yellow', mustard: 'yellow',
  pink: 'pink', gulabi: 'pink', गुलाबी: 'pink', peach: 'pink',
  black: 'black', kala: 'black', kaala: 'black', kali: 'black', काला: 'black', काली: 'black',
  white: 'white', safed: 'white', सफेद: 'white', सफ़ेद: 'white', ivory: 'white', cream: 'white',
  gold: 'gold', golden: 'gold', sunehra: 'gold', sunhara: 'gold', सुनहरा: 'gold',
  silver: 'silver', orange: 'orange', narangi: 'orange', purple: 'purple', baingani: 'purple', jamuni: 'purple',
  beige: 'beige', brown: 'brown', bhura: 'brown',
}

const OCCASIONS: Record<string, string> = {
  bridal: 'bridal', bride: 'bridal', wedding: 'bridal', shaadi: 'bridal', shadi: 'bridal', शादी: 'bridal', dulhan: 'bridal', दुल्हन: 'bridal',
  festive: 'festive', festival: 'festive', tyohar: 'festive', त्योहार: 'festive', diwali: 'festive', puja: 'festive', pooja: 'festive',
  party: 'party', पार्टी: 'party', reception: 'party', sangeet: 'party',
  casual: 'everyday', everyday: 'everyday', daily: 'everyday', office: 'everyday', rozana: 'everyday',
}

const FABRICS: Record<string, string> = {
  silk: 'silk', सिल्क: 'silk', resham: 'silk', cotton: 'cotton', सूती: 'cotton', suti: 'cotton', velvet: 'velvet', makhmal: 'velvet',
  georgette: 'georgette', chiffon: 'chiffon', net: 'net', organza: 'organza', brocade: 'brocade', banarasi: 'brocade', linen: 'linen', satin: 'satin',
}

const STOPWORDS = new Set([
  'blouse', 'blouses', 'ब्लाउज़', 'ब्लाउज', 'under', 'below', 'less', 'than', 'within', 'upto', 'up', 'to', 'above', 'over', 'more',
  'rs', 'rupees', 'inr', '₹', 'colour', 'color', 'rang', 'ka', 'ki', 'ke', 'ek', 'mujhe', 'chahiye', 'dikhao', 'show', 'me', 'a', 'an', 'the',
  'for', 'with', 'in', 'se', 'kam', 'zyada', 'jyada', 'tak', 'wala', 'wali', 'से', 'कम', 'तक', 'चाहिए', 'मुझे', 'का', 'की', 'के', 'and', 'or',
])

export interface ParsedQuery {
  text: string
  colour?: string
  occasion?: string
  fabric?: string
  maxPricePaise?: number
  minPricePaise?: number
}

export function parseSearch(input: string): ParsedQuery {
  const raw = input.toLowerCase().replace(/[,]/g, ' ').trim()
  const result: ParsedQuery = { text: '' }

  // Price: "under 2000", "below ₹2,000", "2000 se kam", "2000 tak", "above 1500", "1500 se zyada", "1000-3000"
  const range = raw.match(/(\d{3,6})\s*(?:-|to|से)\s*(\d{3,6})/)
  if (range) { result.minPricePaise = +range[1] * 100; result.maxPricePaise = +range[2] * 100 }
  const max = raw.match(/(?:under|below|less than|within|upto|up to|max)\s*(?:rs\.?|₹|inr)?\s*(\d{3,6})/) || raw.match(/(\d{3,6})\s*(?:rs|rupees|₹)?\s*(?:se kam|tak|से कम|तक|or less|and below)/)
  if (max && !range) result.maxPricePaise = +max[1] * 100
  const min = raw.match(/(?:above|over|more than|min)\s*(?:rs\.?|₹|inr)?\s*(\d{3,6})/) || raw.match(/(\d{3,6})\s*(?:rs|rupees|₹)?\s*(?:se zyada|se jyada|से ज़्यादा|से ज्यादा)/)
  if (min && !range) result.minPricePaise = +min[1] * 100

  const remaining: string[] = []
  for (const word of raw.replace(/\d{3,6}/g, ' ').split(/\s+/).filter(Boolean)) {
    const w = word.replace(/[.!?]/g, '')
    if (!result.colour && COLOURS[w]) { result.colour = COLOURS[w]; continue }
    if (!result.occasion && OCCASIONS[w]) { result.occasion = OCCASIONS[w]; continue }
    if (!result.fabric && FABRICS[w]) { result.fabric = FABRICS[w]; continue }
    if (STOPWORDS.has(w) || w.length < 2) continue
    remaining.push(w)
  }
  result.text = remaining.join(' ')
  return result
}

export function describeParsed(p: ParsedQuery): string[] {
  const chips: string[] = []
  if (p.colour) chips.push(`Colour: ${p.colour}`)
  if (p.occasion) chips.push(`Occasion: ${p.occasion}`)
  if (p.fabric) chips.push(`Fabric: ${p.fabric}`)
  if (p.minPricePaise && p.maxPricePaise) chips.push(`₹${p.minPricePaise / 100}–₹${p.maxPricePaise / 100}`)
  else if (p.maxPricePaise) chips.push(`Under ₹${p.maxPricePaise / 100}`)
  else if (p.minPricePaise) chips.push(`Above ₹${p.minPricePaise / 100}`)
  return chips
}
