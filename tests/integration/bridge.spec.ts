import { expect, test } from '@playwright/test'
import { longBridge, shortBridge } from '../fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/tests/integration/bench.html')
  await expect(page.locator('#ready')).toHaveText('Pronto')
})

for (const [title, parts, passed, reason] of [
  ['campata unica', longBridge, true, 'stabile'],
  ['due campate', shortBridge, true, 'stabile'],
  ['pilastro assente', shortBridge.filter(([port]) => port !== 'pier'), false, 'Perdita di appoggio'],
  ['travi sovraccariche', longBridge.map(([port, part]) => [port, part.replace('oak', 'pine')] as [string, string]), false, 'Sovraccarico'],
] as const) {
  test(`ponte: ${title}`, async ({ page }) => {
    expect(await page.evaluate(data => window.bench.run('bridge', data), parts)).toBeNull()
    await page.waitForFunction(() => window.bench.frame?.verdict)
    const result = await page.evaluate(() => window.bench.frame)
    expect(result?.verdict, JSON.stringify(result)).toBe(passed ? 'passed' : 'failed')
    expect(result?.message).toContain(reason)
    await page.evaluate(() => window.bench.stop())
    expect(await page.evaluate(() => window.bench.bodies())).toBe(0)
  })
}
