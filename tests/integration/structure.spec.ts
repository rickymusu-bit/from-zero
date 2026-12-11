import {expect,test} from '@playwright/test'
for(const dt of [1/60,1/120])test('S2 giunti e cedimento interno a '+1/dt+' Hz',async({page})=>{
  await page.goto('http://127.0.0.1:4183/tests/integration/structure.html?dt='+dt)
  const out=page.locator('output')
  await expect(out).not.toBeEmpty()
  const raw=await out.textContent();console.log(raw)
  const d=JSON.parse(raw!)
  expect(d.cycle).toBeLessThan(.01)
  for(const rig of [d.wood,d.iron]){expect(rig.drift).toBeLessThan(.01);expect(rig.angle).toBeLessThan(1)}
  for(const hinge of [d.pendulum,d.wheel]){expect(hinge.drift).toBeLessThan(.01);expect(hinge.omega).toBeGreaterThan(.5)}
  expect(d.pendulum.low).toBeLessThan(.55)
  for(const b of [d.beam,d.pole]){
    expect(b.survived).toBe(true);expect(b.broken).toBe(true);expect(b.attached).toBe(true)
    expect(b.moment).toBeGreaterThan(65);expect(b.moment).toBeLessThan(120)
  }
  expect(d.rope.slack).toBe(0);expect(d.rope.peak).toBeGreaterThan(1);expect(d.rope.dragged).toBeGreaterThan(.01);expect(d.rope.broken).toBe(true)
})
