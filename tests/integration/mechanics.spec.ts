import { expect, test } from '@playwright/test'

for (const dt of [1/60,1/120]) {
  test(`caduta, attrito, rotolamento e leva a ${dt} s`, async ({ page }, info) => {
    await page.goto(`http://127.0.0.1:4183/tests/integration/mechanics.html?dt=${dt}`)
    const out = page.locator('output')
    await expect(out).toContainText('ends')
    const m = JSON.parse((await out.textContent())!)
    console.log(JSON.stringify(m))
    await info.attach('misure', { body: JSON.stringify(m), contentType: 'application/json' })
    expect(Math.abs(m.dropAtHalf - (3 - 0.5*9.81*0.5**2))).toBeLessThan(0.06)
    expect(m.rest).toBeCloseTo(0.16, 2)
    expect(m.restSpeed).toBeLessThan(0.01)
    expect(m.low.travel).toBeLessThan(0.03)
    expect(m.high.travel).toBeGreaterThan(0.2)
    expect(m.rolling.travel).toBeGreaterThan(0.2)
    expect(Math.abs(Math.abs(m.rolling.omega)*0.06 - m.rolling.speed)).toBeLessThan(0.08)
    expect(m.ends[0]).toBeGreaterThan(0.08)
    expect(m.ends[1]).toBeLessThan(-0.08)
  })
}
