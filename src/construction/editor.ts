import { accepts, available, emptyPort, validateBlueprint } from './blueprint'
import type { Blueprint, Board, Placement, Turn } from './blueprint'

export class Editor {
  private past: Blueprint[] = []
  private future: Blueprint[] = []
  private nextId = 1
  blueprint: Blueprint

  constructor(readonly board: Board, blueprint: Blueprint = []) {
    if (!validateBlueprint(blueprint, board)) throw new Error('Progetto non valido')
    this.blueprint = blueprint
    while (blueprint.some(piece => piece.id === `p${this.nextId}`)) this.nextId++
  }

  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  private commit(next: Blueprint) {
    if (!validateBlueprint(next, this.board)) return false
    this.past.push(this.blueprint)
    if (this.past.length > 40) this.past.shift()
    this.future = []
    this.blueprint = next
    return true
  }

  place(partId: string, portId: string, turn: Turn, attached = true, replacing?: string) {
    const part = this.board.parts.find(spec => spec.id === partId)
    const port = this.board.ports.find(spec => spec.id === portId)
    if (!part || !port || !accepts(part, port, turn)) return 'L’ancoraggio non è compatibile con questo pezzo.'
    const otherPieces = this.blueprint.filter(piece => piece.id !== replacing)
    if (otherPieces.some(piece => piece.port === portId)) return 'Questo ancoraggio è occupato.'
    if (available(otherPieces, part) <= 0) return 'Hai usato tutti i pezzi di questo tipo.'
    let id = replacing
    if (!id) {
      while (this.blueprint.some(piece => piece.id === `p${this.nextId}`)) this.nextId++
      id = `p${this.nextId++}`
    }
    const next = [...otherPieces, { id, part: partId, port: portId, turn, attached }]
    this.commit(next)
    return null
  }

  duplicate(piece: Placement) {
    const part = this.board.parts.find(spec => spec.id === piece.part)!
    const port = emptyPort(this.board, this.blueprint, part)
    if (!port) return 'Serve un ancoraggio compatibile libero.'
    return this.place(piece.part, port.id, 0)
  }

  remove(id: string) {
    if (this.blueprint.some(piece => piece.id === id)) this.commit(this.blueprint.filter(piece => piece.id !== id))
  }

  reset() {
    if (this.blueprint.length) this.commit([])
  }

  undo() {
    const previous = this.past.pop()
    if (!previous) return
    this.future.push(this.blueprint)
    this.blueprint = previous
  }

  redo() {
    const next = this.future.pop()
    if (!next) return
    this.past.push(this.blueprint)
    this.blueprint = next
  }

  validateTrial() {
    return this.blueprint.some(piece => !piece.attached) ? 'Aggancia tutti i pezzi in anteprima prima del collaudo.' : null
  }
}
