import { expect,test } from 'vitest'
import { materials, poleDemand, section } from '../../src/science/materials'
import { axialRigidity, CordStock, knottedCapacity, tension } from '../../src/science/cordage'

test('trave centrale e compressione, immediatamente sotto/sopra soglia', () => {
  const d = 0.12, L = 6, { inertia } = section(d)
  const pcr = Math.PI**2 * materials.wood.modulus * inertia/(2*L)**2
  const bendingLimit = materials.wood.bending * inertia/(d/2)
  for (const factor of [0.99,1.01]) {
    expect(poleDemand(d,L,-pcr*factor,0,0,0).utilization).toBeCloseTo(factor,9)
    const centerLoad = 4*bendingLimit*factor/L
    expect(poleDemand(d,L,0,0,centerLoad*L/4,0).utilization).toBeCloseTo(factor,9)
  }
  expect(poleDemand(2*d,L,-pcr,0,0,0).euler).toBeCloseTo(16*pcr,6)
  expect(poleDemand(d,L,pcr,0,0,0).utilization).toBeLessThan(0.1)
})

test('corda unilaterale e lavoro elastico in estensione quasistatica', () => {
  const rest = 2, delta = 0.15
  expect(tension(1.9,rest,2,0,1/60)).toBe(0)
  expect(tension(2.001,rest,-10,0,1/60)).toBe(0)
  const final = tension(rest+delta,rest,0,0,1/60)
  expect(final*delta/2).toBeCloseTo(axialRigidity*delta**2/(2*rest),9)
  for (const factor of [0.99,1.01]) {
    expect(tension(rest*(1+factor*knottedCapacity/axialRigidity),rest,0,0,1/60)).toBeCloseTo(factor*knottedCapacity,8)
  }
})

test('taglio, rottura, recupero e giunzione conservano il metraggio', () => {
  const stock = new CordStock(80)
  for (const invalid of [-1,0,81,NaN]) expect(stock.cut(invalid)).toBeUndefined()
  const a = stock.cut(10)!
  stock.recover(a,true)
  expect(stock.coils.map(c=>c.length)).toEqual([70,5,5])
  expect(stock.cut(75)).toBeUndefined()
  expect(stock.splice()).toBe(true)
  expect(stock.free+stock.overlap).toBeCloseTo(80,10)
  const joined = stock.cut(72)!
  expect(joined.splices).toHaveLength(1)
  stock.recover(joined,false)
  expect(stock.free+stock.overlap).toBeCloseTo(80,10)
})
