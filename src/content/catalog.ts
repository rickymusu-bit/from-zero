import type { Board, PartSpec, Port } from '../construction/blueprint'

export const colors = {
  wood: '#ad7544', oak: '#d89b58', metal: '#708d91', brass: '#ddaf54',
  rock: '#78817a', red: '#b46549', mint: '#85bfa5',
}

export const beam: PartSpec = {
  id: 'beam', kind: 'beam', name: 'Trave di legno', shape: 'beam', dimensions: [1.4, 0.16, 0.23],
  color: colors.wood, mass: 500 * 1.4 * 0.16 * 0.23, stock: 3,
}
export const block: PartSpec = {
  id: 'block', kind: 'block', name: 'Blocco di pietra', shape: 'box', dimensions: [0.35, 0.35, 0.35],
  color: colors.rock, mass: 2500 * 0.35 ** 3, stock: 3,
}
export const axle: PartSpec = {
  id: 'axle', kind: 'axle', name: 'Asse', shape: 'beam', dimensions: [0.65, 0.11, 0.11],
  color: colors.metal, mass: 1.5, stock: 2,
}
export const wheel: PartSpec = {
  id: 'wheel', kind: 'wheel', name: 'Ruota', shape: 'disc', dimensions: [0.6, 0.6, 0.16],
  color: colors.oak, mass: 1.9, stock: 2,
}
export const support: PartSpec = {
  id: 'support', kind: 'support', name: 'Supporto', shape: 'support', dimensions: [0.32, 0.52, 0.42],
  color: colors.rock, mass: 4, stock: 3,
}
export const spring: PartSpec = {
  id: 'spring', kind: 'spring', name: 'Molla', shape: 'spring', dimensions: [0.25, 0.44, 0.25],
  color: colors.metal, mass: 0.2, stock: 2, data: { stiffness: 80, damping: 1.5 },
}
export const clamp: PartSpec = {
  id: 'clamp', kind: 'clamp', name: 'Giunto rigido', shape: 'box', dimensions: [0.31, 0.15, 0.24],
  color: colors.brass, mass: 0.5, stock: 3,
}
export const hinge: PartSpec = {
  id: 'hinge', kind: 'hinge', name: 'Cerniera', shape: 'disc', dimensions: [0.24, 0.24, 0.18],
  color: colors.metal, mass: 0.5, stock: 2,
}

export const sandbox: Board = {
  parts: [beam, block, axle, wheel, support, spring, clamp, hinge],
  ports: Array.from({ length: 10 }, (_, index): Port => ({
    id: `cell-${index + 1}`, name: `Banco ${index + 1}`,
    at: [(index % 5 - 2) * 1.6, 0.08, index < 5 ? -1 : 1],
    accepts: ['beam', 'block', 'axle', 'wheel', 'support', 'spring', 'clamp', 'hinge'],
    turns: [0, 1, 2, 3],
  })),
}
