import { expect, test } from 'vitest'
import { combinedMass, liftModel, massFromMoments, signedMoment } from '../../src/science/statics'

test('momenti della leva ideale e stima della massa ignota', () => {
  expect(signedMoment([{ mass: 10, arm: -1 }, { mass: 5, arm: 2 }])).toBeCloseTo(0)
  expect(massFromMoments([{ mass: 5, arm: 1.5 }], -1)).toBeCloseTo(7.5)
  expect(signedMoment([{ mass: 10, arm: -2 }, { mass: 5, arm: 1 }])).toBeLessThan(0)
})

test('la leva scambia forza e corsa, il rendimento riduce il lavoro utile', () => {
  for (const long of [2, 2.5]) {
    const lift = liftModel(long, 0.5, 0.9, 170, 0.2)
    expect(lift.forceOut).toBeGreaterThan(54.5 * 9.81)
    expect(lift.forceOut * 0.2).toBeCloseTo(0.9 * lift.workIn)
  }
  expect(liftModel(1.25, 0.5, 0.9, 185, 0.2).forceOut).toBeLessThan(54.5 * 9.81)
})

test('il baricentro e l’inerzia includono la disposizione delle masse', () => {
  const center = combinedMass([
    { weight: 10, x: -1, y: 0, size: [1, 1, 1] },
    { weight: 5, x: 2, y: 0, size: [1, 1, 1] },
  ])
  expect(center.centerX).toBeCloseTo(0)
  expect(center.mass).toBe(15)
  expect(center.iz).toBeCloseTo(32.5)
})
