import { simpleTextToHtml } from './simpleText'

describe('simpleTextToHtml', () => {
  it('converts headings, lists, bold and links', () => {
    const html = simpleTextToHtml('## Returns\nWithin **7 days**.\n\n- Item one\n- Item two\n\n1. First\n2. Second\n\n[Contact](/contact)')
    expect(html).toContain('<h2>Returns</h2>')
    expect(html).toContain('<strong>7 days</strong>')
    expect(html).toContain('<ul>\n<li>Item one</li>\n<li>Item two</li>\n</ul>')
    expect(html).toContain('<ol>')
    expect(html).toContain('<a href="/contact">Contact</a>')
  })
  it('escapes HTML so scripts cannot be injected', () => {
    const html = simpleTextToHtml('Hello <script>alert(1)</script> [x](javascript:alert(1))')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('href="javascript')
  })
})
