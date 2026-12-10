import { expect, test } from '@playwright/test'
import { millParts, waterParts } from '../fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/tests/integration/bench.html')
  await expect(page.locator('#ready')).toHaveText('Pronto')
})

for (const [title, parts, passed] of [
  ['ruota piccola con pale concave', waterParts(), true],
  ['ruota grande con pale piatte', waterParts(0.18, '8-flat'), true],
  ['ruota fuori dal flusso', waterParts(0.16, '8-cup', 0), false],
] as const) {
  test(title, async ({ page }) => {
    expect(await page.evaluate(data => window.bench.run('water', data), parts)).toBeNull()
    await page.waitForFunction(() => window.bench.frame?.verdict)
    const frame = await page.evaluate(() => window.bench.frame)
    const power = frame?.readings.find(item => item.label === 'Potenza al carico')?.value ?? -1
    expect(frame?.verdict, JSON.stringify(frame)).toBe(passed ? 'passed' : 'failed')
    if (passed) {
      expect(power).toBeGreaterThanOrEqual(30)
      expect(power).toBeLessThanOrEqual(frame!.readings.find(item => item.label === 'Limite della ruota')!.value)
    } else {
      expect(power).toBe(0)
    }
  })
}

for (const ratio of [2, 3, 1, 6]) {
  test(`trasmissione ${ratio}:1 sotto carico`, async ({ page }) => {
    expect(await page.evaluate(data => window.bench.run('mill', data), millParts(ratio))).toBeNull()
    await page.waitForFunction(() => window.bench.frame?.verdict)
    const frame = await page.evaluate(() => window.bench.frame)
    const valid = ratio === 2 || ratio === 3
    expect(frame?.verdict, JSON.stringify(frame)).toBe(valid ? 'passed' : 'failed')
    if (valid) expect(frame!.readings.find(item => item.label === 'Coppia al carico')!.value).toBeCloseTo(8)
    else expect(frame?.message).toContain(ratio === 1 ? 'stallo' : 'fascia di velocità')
  })
}
