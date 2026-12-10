import { expect, test } from 'vitest'
import { spanLoads } from '../../src/science/structures'

test('la reazione totale bilancia carico proprio e carico mobile', () => {
  const loads = spanLoads(4, 6, 25, 2)
  expect(loads.left + loads.right).toBeCloseTo((6 * 4 + 25) * 9.81)
  expect(loads.left).toBeCloseTo(loads.right)
  expect(loads.moment).toBeCloseTo(362.97)
})

test('accorciare la luce riduce il momento e lascia un margine per le travi leggere', () => {
  expect(spanLoads(2, 3, 25, 1).moment).toBeCloseTo(137.34)
  expect(spanLoads(4, 3, 25, 2).moment).toBeGreaterThan(190)
})
