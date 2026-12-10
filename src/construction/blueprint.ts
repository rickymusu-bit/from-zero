export type Point = readonly [number, number, number]
export type Shape = 'box' | 'disc' | 'beam' | 'support' | 'spring'
export type Turn = 0 | 1 | 2 | 3

export interface PartSpec {
  id: string
  name: string
  kind: string
  shape: Shape
  dimensions: Point
  color: string
  stock: number
  mass?: number
  data?: Readonly<Record<string, number>>
}

export interface Port {
  id: string
  name: string
  at: Point
  accepts: readonly string[]
  turns?: readonly Turn[]
}

export interface Board {
  parts: readonly PartSpec[]
  ports: readonly Port[]
}

export interface Placement {
  id: string
  part: string
  port: string
  turn: Turn
  attached: boolean
}

export type Blueprint = readonly Placement[]

export function available(blueprint: Blueprint, part: PartSpec) {
  return part.stock - blueprint.filter(piece => piece.part === part.id).length
}

export function accepts(part: PartSpec, port: Port, turn: Turn) {
  return port.accepts.includes(part.kind) && (port.turns ?? [0]).includes(turn)
}

export function validateBlueprint(value: unknown, board: Board): value is Blueprint {
  if (!Array.isArray(value) || value.length > 30) return false
  const ids = new Set<string>()
  const ports = new Set<string>()
  const used = new Map<string, number>()
  for (const piece of value) {
    if (!piece || typeof piece.id !== 'string' || !/^p\d+$/.test(piece.id) ||
        typeof piece.attached !== 'boolean' || ids.has(piece.id) || ports.has(piece.port)) return false
    const part = board.parts.find(spec => spec.id === piece.part)
    const port = board.ports.find(spec => spec.id === piece.port)
    if (!part || !port || !accepts(part, port, piece.turn)) return false
    const count = (used.get(part.id) ?? 0) + 1
    if (count > part.stock) return false
    used.set(part.id, count)
    ids.add(piece.id)
    ports.add(piece.port)
  }
  return true
}

export function installed(blueprint: Blueprint, board: Board, port: string) {
  const part = blueprint.find(piece => piece.port === port && piece.attached)?.part
  return board.parts.find(spec => spec.id === part)
}

export function emptyPort(board: Board, blueprint: Blueprint, part: PartSpec) {
  return board.ports.find(port => accepts(part, port, 0) && !blueprint.some(piece => piece.port === port.id))
}
