import { parseSearch } from './searchParse'

describe('parseSearch', () => {
  it('extracts colour, occasion and max price in English', () => {
    expect(parseSearch('Red bridal blouse under 2000')).toEqual({ text: '', colour: 'red', occasion: 'bridal', maxPricePaise: 200000 })
  })
  it('understands Hinglish voice queries', () => {
    const p = parseSearch('Mujhe green colour ka silk blouse chahiye.')
    expect(p.colour).toBe('green')
    expect(p.fabric).toBe('silk')
    expect(p.text).toBe('')
  })
  it('understands "se kam" and Devanagari', () => {
    expect(parseSearch('लाल ब्लाउज़ 1500 से कम').colour).toBe('red')
    expect(parseSearch('laal blouse 1500 se kam').maxPricePaise).toBe(150000)
  })
  it('handles ranges and minimums', () => {
    expect(parseSearch('velvet 1000-3000')).toMatchObject({ fabric: 'velvet', minPricePaise: 100000, maxPricePaise: 300000 })
    expect(parseSearch('party wear above 2500')).toMatchObject({ occasion: 'party', minPricePaise: 250000, text: 'wear' })
  })
  it('keeps unknown words as keywords', () => {
    expect(parseSearch('mirror work boat neck').text).toBe('mirror work boat neck')
  })
})
