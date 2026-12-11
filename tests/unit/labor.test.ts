import { expect,test } from 'vitest'
import { affordableImpulse, Effort, labor } from '../../src/science/labor'

test('il sostegno immobile affatica e il riposo recupera nel tempo simulato',()=>{
  const worker=new Effort()
  expect(worker.capacity).toBe(labor.peak)
  for(let n=0;n<600;n++) {
    worker.begin(1/60)
    worker.charge(worker.capacity,0)
    worker.finish(true)
  }
  expect(worker.capacity).toBe(labor.sustained)
  expect(worker.work).toBe(0)
  expect(worker.fatigue).toBeGreaterThan(0.05)
  const reserve=worker.reserve
  worker.begin(1)
  worker.finish(false)
  expect(worker.reserve-reserve).toBeCloseTo(labor.recovery)
})

test('potenza e lavoro limitano anche un impulso partendo da fermo',()=>{
  for (const speed of [0,0.2,2,12]) for (const inverseMass of [0.01,0.5,2]) {
    const joules=labor.watts/60
    const j=affordableImpulse(100,speed,inverseMass,joules)
    expect(j*speed+0.5*inverseMass*j*j).toBeCloseTo(joules,9)
    expect(affordableImpulse(0.01,speed,inverseMass,joules)).toBe(0.01)
    expect(affordableImpulse(100,speed,inverseMass,0)).toBe(0)
  }
})
