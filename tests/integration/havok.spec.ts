import { expect, test } from '@playwright/test'

for (const url of ['http://127.0.0.1:4173/', 'http://127.0.0.1:4174/from-zero/']) {
  test(`Havok avanza a passo fisso su ${url}`, async ({ page }) => {
    const wasm = page.waitForResponse(response => /.wasm(?:$|\?)/.test(response.url()))
    await page.goto(`${url}?diagnostica=1`)
    expect((await wasm).ok()).toBe(true)
    const status = page.getByRole('status')
    await expect(status).toContainText('"steps":120', { timeout: 30_000 })
    const data = JSON.parse((await status.textContent())!)
    expect(data.seconds).toBe(2)
    expect(data.fallAtHalf).toBeCloseTo(1.73, 1)
    expect(data.restingHeight).toBeCloseTo(0.5, 1)
    expect(data.slideDistance).toBeGreaterThan(0.3)
    expect(data.slideDistance).toBeLessThan(3)
    expect(data.slideSpeed).toBeLessThan(0.15)
    expect(data.hingeError).toBeLessThan(0.05)
    expect(data.motorSpeed).toBeCloseTo(1.5, 1)
  })
}

test('il campionamento rimane coerente a 30 frame al secondo', async ({ page }) => {
  await page.addInitScript(() => {
    const schedule = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = callback => schedule(() => schedule(callback))
  })
  await page.goto('http://127.0.0.1:4173/?diagnostica=1')
  const status = page.getByRole('status')
  await expect(status).toContainText('"steps":120', { timeout: 30_000 })
  const data = JSON.parse((await status.textContent())!)
  expect(data.seconds).toBe(2)
  expect(data.fallAtHalf).toBeCloseTo(1.73, 1)
  expect(data.motorSpeed).toBeCloseTo(1.5, 1)
})

test('un browser senza WebGL riceve un errore in italiano', async ({ browser }) => {
  const page = await browser.newPage()
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
  })
  await page.goto('http://127.0.0.1:4174/from-zero/')
  await expect(page.getByRole('alert')).toContainText('Il gioco richiede WebGL 2')
  await page.close()
})
