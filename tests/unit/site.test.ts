import { expect, test } from 'vitest'
import { initialPieces, properties, site } from '../../src/world/scenario'

test('geometrie SI, tensori omogenei e inventario deterministico', () => {
  const pieces = initialPieces()
  expect(new Set(pieces.map(p => p.id)).size).toBe(19)
  expect(site.workers).toHaveLength(4)
  expect(pieces.filter(p => p.geometry.kind === 'wood').map(p => p.geometry.length)).toEqual([
    ...Array(8).fill(2), ...Array(6).fill(4), ...Array(4).fill(6)])
  const stone = properties(pieces[0].geometry)
  expect(stone.mass).toBeCloseTo(1000, 9)
  expect(stone.inertia[2]).toBeCloseTo(758.533333, 5)
  const wood = properties(pieces[1].geometry)
  expect(wood.mass).toBeCloseTo(11.76212, 4)
  expect(wood.inertia[1]).toBeCloseTo(wood.mass*0.06**2/2, 8)
  expect(initialPieces()).toEqual(pieces)
})
