export const site = {
  size: 24,
  ropeMeters: 80,
  materials: {
    stone: { density: 1000 / (3 * 0.32 * 0.4), friction: 0.55 },
    wood: { density: 520, friction: 0.45 },
    soil: { friction: 0.60 },
  },
  destination: { x: 1.8, z: 0.7, side: 2 },
  workers: [[-1.6, -1.32], [-3.6, -1.46], [3, -1.45], [0.2, 1.72]],
  push: { mass: 72, reach: 1.15, newtons: 180, watts: 120, seconds: 0.4 },
} as const

export type Geometry = { kind: 'stone'; length: number; height: number; width: number }
  | { kind: 'wood'; length: number; diameter: number }

export function properties(g: Geometry) {
  if (g.kind === 'stone') {
    const { length: a, height: b, width: c } = g
    const mass = a * b * c * site.materials.stone.density
    return { mass, inertia: [b*b+c*c, a*a+c*c, a*a+b*b].map(v => mass*v/12) }
  }
  const r = g.diameter / 2
  const mass = Math.PI*r*r*g.length*site.materials.wood.density
  const transverse = mass*(3*r*r+g.length*g.length)/12
  return { mass, inertia: [transverse, mass*r*r/2, transverse] }
}

export interface Piece {
  id: string
  label: string
  geometry: Geometry
  x: number
  z: number
}

export function initialPieces(): Piece[] {
  const pieces: Piece[] = [{ id: 'monolite', label: 'Monolite', x: -1.3, z: -0.5,
    geometry: { kind: 'stone', length: 3, height: 0.32, width: 0.4 } }]
  const rows = [
    { count: 8, length: 2, diameter: 0.12, x: -3.4, z: -2.18, spacing: -0.26 },
    { count: 6, length: 4, diameter: 0.18, x: 3, z: -2.18, spacing: -0.31 },
    { count: 4, length: 6, diameter: 0.24, x: -0.5, z: 2.45, spacing: 0.38 },
  ]
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      const n = pieces.length
      pieces.push({ id: `palo-${n}`, label: `Palo ${n} · ${row.length} m`,
        x: row.x, z: row.z + i * row.spacing,
        geometry: { kind: 'wood', length: row.length, diameter: row.diameter } })
    }
  }
  return pieces
}
