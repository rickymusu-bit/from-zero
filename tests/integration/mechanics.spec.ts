import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const pivot: [string, string] = ['pivot', 'pivot']
const parts = (arm: string): [string, string][] => [['lever', arm], ['cart', 'cart'], ['hinge', 'hinge'], ['cradle', 'cradle']]
async function outcome(page: Page, expected: 'passed' | 'failed') {
  await page.waitForFunction(() => window.bench.frame?.verdict, { timeout: 45_000 })
  const frame = await page.evaluate(() => window.bench.frame)
  expect(frame?.verdict, JSON.stringify(frame)).toBe(expected)
  await page.evaluate(() => window.bench.stop())
  expect(await page.evaluate(() => window.bench.bodies())).toBe(0)
  return frame!
}
test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/tests/integration/bench.html')
  await expect(page.locator('#ready')).toHaveText('Pronto')
})

test('bilancia con 10 kg a 1 m e 5 kg a 2 m', async ({ page }) => {
  expect(await page.evaluate(p => window.bench.run('calibrate', p), [pivot, ['arm-left-4', 'weight-10'], ['arm-right-8', 'weight-5']] as [string, string][])).toBeNull()
  await outcome(page, 'passed')
})

test('bilancia con una configurazione simmetrica e riconosce i momenti sbilanciati', async ({ page }) => {
  await page.evaluate(p => window.bench.run('calibrate', p), [pivot, ['arm-left-6', 'weight-6'], ['arm-right-6', 'weight-6']] as [string, string][])
  await outcome(page, 'passed')
  await page.evaluate(p => window.bench.run('calibrate', p), [pivot, ['arm-left-8', 'weight-10'], ['arm-right-2', 'weight-5']] as [string, string][])
  await outcome(page, 'failed')
})

for (const sample of [
  { id: 'unknown-a' as const, part: 'weight-5', port: 'arm-right-6', mass: 7.5 },
  { id: 'unknown-b' as const, part: 'weight-8', port: 'arm-right-6', mass: 12 },
]) {
  test(`stima della massa ${sample.id}`, async ({ page }) => {
    await page.evaluate(s => window.bench.run(s.id, [['pivot', 'pivot'], [s.port, s.part]]), sample)
    await page.waitForFunction(() => window.bench.frame?.prompt === 'estimate')
    expect(await page.evaluate(() => window.bench.frame?.readings.some(value => value.label.includes('riferimento')))).toBe(false)
    await page.evaluate(mass => { window.bench.action('estimate', mass); window.bench.action('resume', 0) }, sample.mass)
    await outcome(page, 'passed')
  })
}

for (const [arm, force] of [['lever-2', 165], ['lever-2.5', 150]] as const) {
  test(`consegna 50 kg con ${arm}`, async ({ page }) => {
    expect(await page.evaluate(p => window.bench.run('boulder', p), parts(arm))).toBeNull()
    await page.evaluate(value => { window.bench.action('force', value); window.bench.action('lift', value) }, force)
    await page.waitForFunction(() => {
      const frame = window.bench.frame
      return frame?.message.includes('Culla bloccata') || frame?.verdict
    })
    expect(await page.evaluate(() => window.bench.frame?.message)).toContain('Culla bloccata')
    await page.evaluate(() => window.bench.action('drive', 0))
    const result = await outcome(page, 'passed')
    expect(result.readings.find(value => value.label === 'Sollevamento')?.value).toBeGreaterThanOrEqual(0.20)
    expect(result.readings.find(value => value.label === 'Lavoro immesso')?.value).toBeGreaterThan(98.1)
  })
}

test('la leva corta non alza il masso entro 200 N', async ({ page }) => {
  await page.evaluate(p => window.bench.run('boulder', p), parts('lever-1.25'))
  await page.evaluate(() => { window.bench.action('force', 200); window.bench.action('lift', 200) })
  await outcome(page, 'failed')
})
