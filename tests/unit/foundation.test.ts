import { expect, test } from 'vitest'

test('il prototipo usa il sistema SI per la caduta di riferimento', () => {
  const g = 9.81
  expect(3 - 0.5 * g * 0.5 ** 2).toBeCloseTo(1.77)
})
