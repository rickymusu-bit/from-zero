import { expect, test } from '@playwright/test'

for (const dt of [1/60, 1/120]) {
  test(`capacità Havok a ${dt} s`, async ({ page }, info) => {
    await page.goto(`http://127.0.0.1:4183/tests/integration/bench.html?dt=${dt}`)
    const output = page.locator('#ready')
    await expect(output).toContainText('rebuildMedianMs')
    const data = JSON.parse((await output.textContent())!)
    await info.attach('misure', { body: JSON.stringify(data), contentType: 'application/json' })
    console.log(JSON.stringify(data))
    expect(data.omega).toBeCloseTo(18 * dt, 3)
    expect(data.vy).toBeCloseTo((6 - 9.81) * dt, 3)
    expect(data.impact).toBeGreaterThan(0)
    expect(data.filtered).toBeLessThan(-2)
    expect(data.massRatio).toBe(100)
    expect(Math.abs(data.supported - 0.4)).toBeLessThan(0.03)
    expect(data.rest).toBeCloseTo(0.16, 2)
    expect(data.afterEdit).toBeCloseTo(data.rest, 3)
    expect(data.lowered).toBeCloseTo(-0.34, 2)
    expect(data.sleeping).toBe(true)
    expect(data.jointY).toBeCloseTo(3, 2)
    expect(Math.abs(data.jointImpulse)).toBeCloseTo(10 * 9.81 * dt, 1)
  })
}

test('la regressione C1 apre il cantiere nella build statica', async ({ page }) => {
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=casa')
  await expect(page.getByText('La casa comune', { exact: true })).toBeVisible()
})

test('cinque ricostruzioni rilasciano corpi e mesh del cantiere', async ({ page }) => {
  await page.goto('http://127.0.0.1:4183/tests/integration/lifecycle.html')
  await expect(page.locator('output')).toContainText('disposed')
  const runs = JSON.parse((await page.locator('output').textContent())!)
  expect(runs).toEqual(Array(5).fill({ initial: 0.16, live: 57, links: 1, terminal: '', disposed: 0, meshes: 0 }))
})
