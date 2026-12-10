import {test,expect} from '@playwright/test'

for (const dt of [1/60,1/120]) {
  test(`terreno M3, contatti e ancoraggio a ${dt} s`,async({page},info)=>{
    await page.goto(`http://127.0.0.1:4183/tests/integration/terrain.html?dt=${dt}`)
    const out=page.locator('output')
    await expect(out).toContainText('{')
    const m=JSON.parse((await out.textContent())!)
    console.log(JSON.stringify(m))
    await info.attach('misure-terreno',{body:JSON.stringify(m),contentType:'application/json'})
    expect(m.error).toBeUndefined()
    expect(m.rest).toBeCloseTo(0.16,2)
    expect(m.fallen).toBeLessThan(-0.09)
    expect(m.jump).toBeLessThan(1e-6)
    expect(m.qSmall).toBeGreaterThan(soilThreshold)
    expect(m.smallY).toBeLessThan(m.largeY-0.01)
    expect(m.held).toBeLessThan(0.08)
    expect(m.capacityBefore).toBeGreaterThan(3)
    expect(m.capacityAfter).toBeLessThan(m.capacityBefore*0.5)
    expect(m.travel).toBeGreaterThan(0.35)
    expect(m.rayError).toBeLessThan(0.002)
    expect(m.rebuild).toBeGreaterThan(1)
    expect(m.rampY).toBeGreaterThan(0.18)
  })
}
const soilThreshold=47_500
