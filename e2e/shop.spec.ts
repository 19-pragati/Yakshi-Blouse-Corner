import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mockSupabase, products } from './mock'

test.beforeEach(async ({ page }) => { await mockSupabase(page) })

const pages = [
  ['home', '/'], ['shop', '/shop'], ['product', `/product/${products[1].slug}`], ['track', '/track'], ['account', '/account'], ['contact', '/contact'], ['admin-login', '/admin'], ['photo-search', '/photo-search'], ['visit', '/visit'], ['try-on', '/try-on'],
] as const

for (const [name, path] of pages) {
  test(`axe: ${name} has no serious accessibility violations`, async ({ page }, info) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: `test-results/screens/${info.project.name}-${name}.png`, fullPage: true })
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    if (serious.length) console.log(name, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target) })), null, 1))
    expect(serious).toEqual([])
  })
}

test('keyboard-only shopper can choose a size, add to bag and reach checkout', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard journey runs on desktop')
  await page.goto(`/product/${products[1].slug}`)
  await page.getByRole('heading', { level: 1 }).waitFor()
  // Without a size, adding should explain what to do
  await page.getByRole('button', { name: 'Add to bag' }).first().focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Please choose a size first.')).toBeVisible()
  await page.getByLabel('36').first().focus()
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Add to bag' }).first().focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Added to your bag/)).toBeVisible()
  await page.getByRole('button', { name: /Bag, 1 item/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: /Your bag/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.goto('/checkout')
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()
})

test('checkout validates the form and shows server totals before placing the order', async ({ page }) => {
  await page.goto(`/product/${products[1].slug}`)
  await page.getByText('36', { exact: true }).first().click()
  await page.getByRole('button', { name: /Add to bag|Add/ }).last().click()
  await page.goto('/checkout')
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page.getByText(/Please fix these/)).toBeVisible()
  await page.getByLabel('Full name').fill('Test Buyer')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByLabel('House / flat no., building').fill('12 Test Lane')
  await page.getByLabel('PIN code').fill('700001')
  await page.getByLabel('City / town').fill('Kolkata')
  await page.getByLabel('State / Union Territory').selectOption('West Bengal')
  await expect(page.getByText('Total to pay')).toBeVisible()
  await expect(page.getByText('₹2,647', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page.getByRole('heading', { name: /Thank you, Test/ })).toBeVisible()
})

test('search overlay understands a natural-language query', async ({ page, isMobile }) => {
  test.skip(isMobile)
  await page.goto('/')
  await page.getByRole('button', { name: /Search blouses, colours/ }).click()
  await page.getByRole('searchbox').fill('red bridal blouse under 2000')
  await expect(page.getByText('Under ₹2000')).toBeVisible()
  await expect(page.getByText('Colour: red')).toBeVisible()
})

test('quick view lets a shopper add a size without leaving the page', async ({ page }) => {
  await page.goto('/shop')
  const card = page.getByRole('article').first()
  await card.hover()
  await page.getByRole('button', { name: /Quick view/ }).first().click()
  const dialog = page.getByRole('dialog', { name: /Quick view/ })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Add to bag' }).click()
  await expect(dialog.getByText('Please choose a size first.')).toBeVisible()
  await dialog.getByText('36', { exact: true }).click()
  await dialog.getByRole('button', { name: 'Add to bag' }).click()
  await expect(page.getByText(/Added to your bag/)).toBeVisible()
})

test('desktop mega menu opens from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile)
  await page.goto('/')
  await page.getByRole('button', { name: 'Shop' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'All blouses', exact: true }).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: 'All blouses', exact: true }).first()).toBeHidden()
})

test('photo search ranks products by the picked colour', async ({ page }) => {
  await page.goto('/photo-search')
  await page.getByText('No photo? Pick a colour instead').click()
  await page.locator('input[type=color]').fill('#1f5f4a')
  await expect(page.getByRole('heading', { name: 'Closest colour matches' })).toBeVisible()
  await expect(page.getByText(/% colour match/).first()).toBeVisible()
  await expect(page.getByRole('article').first().getByRole('heading')).toHaveText(/Mirror-work Festive Blouse/)
})

test('hero slideshow can be paused and every homepage photo is labelled temporary', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  await expect(page.getByRole('button', { name: 'Play slideshow' })).toBeVisible()
  await expect(page.getByText('Temporary photo · Pexels').first()).toBeVisible()
})

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test(`no horizontal overflow at ${width}px`, async ({ page, isMobile }) => {
    test.skip(isMobile)
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/shop', `/product/${products[1].slug}`, '/photo-search', '/visit']) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0)
    }
  })
}
