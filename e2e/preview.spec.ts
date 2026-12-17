import { test } from '@playwright/test'
import { mockSupabase } from './mock'

// Not a pass/fail test: scrolls like a visitor (so scroll-in animations play) and saves review screenshots.
test.skip(!process.env.PREVIEW, 'set PREVIEW=1 to capture design previews')
test.setTimeout(120_000)
for (const path of ['/', '/shop', '/photo-search', '/visit']) {
  test(`preview ${path}`, async ({ page }, info) => {
    await mockSupabase(page)
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Pause slideshow' }).click().catch(() => {})
    const h = await page.evaluate(() => document.body.scrollHeight)
    for (let y = 0; y < h; y += 400) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(120) }
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(300)
    const name = path === '/' ? 'home' : path.slice(1)
    await page.screenshot({ path: `test-results/preview/${info.project.name}-${name}.png`, fullPage: true })
  })
}

test('preview menu and quick view', async ({ page, isMobile }, info) => {
  await mockSupabase(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  if (!isMobile) {
    await page.getByRole('button', { name: 'Shop' }).hover()
    await page.waitForTimeout(700)
    await page.screenshot({ path: `test-results/preview/${info.project.name}-megamenu.png` })
    await page.mouse.move(5, 600)
  }
  await page.goto('/shop')
  await page.waitForLoadState('networkidle')
  if (isMobile) await page.getByRole('button', { name: /Quick view and add/ }).first().click()
  else { await page.getByRole('article').first().hover(); await page.getByRole('button', { name: /Quick view/ }).first().click() }
  await page.waitForTimeout(900)
  await page.screenshot({ path: `test-results/preview/${info.project.name}-quickview.png` })
})
