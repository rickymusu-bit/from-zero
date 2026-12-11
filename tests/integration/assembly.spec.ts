import {expect,test} from '@playwright/test'
for(const dt of [1/60,1/120])test('S4 prestazioni e cleanup della scena a 30 pezzi a '+1/dt+' Hz',async({page})=>{
  await page.goto('http://127.0.0.1:4183/tests/integration/assembly.html?dt='+dt)
  const out=page.locator('output')
  await expect(out).not.toBeEmpty({timeout:30000})
  const raw=await out.textContent();console.log(raw)
  const d=JSON.parse(raw!)
  expect(d.airDifference).toBeLessThan(.001)
  expect(d.counts).toEqual(Array(4).fill([60,15,30,76,77]))
  expect(d.after).toEqual([0,0]);expect(d.poseError).toBeLessThan(.001)
  expect(d.parts).toBe(30);expect(d.links).toBe(15)
})
