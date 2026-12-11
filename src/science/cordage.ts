import { materials, section } from './materials'

const rope = materials.rope
export const axialRigidity = rope.modulus * section(rope.diameter).area
export const knottedCapacity = rope.strength * section(rope.diameter).area * rope.knotEfficiency

// Backward Euler for the single length coordinate. w = J M^-1 J^T (1/kg).
export function tension(length: number, rest: number, rate: number, w: number, dt: number, rigidity = axialRigidity) {
  if (!(rest > 0) || dt <= 0) return 0
  // Only the fraction after reaching L0 transfers impulse if a span takes up slack.
  const active = length >= rest ? dt : rate > 0 ? dt - (rest-length)/rate : 0
  if (active <= 0) return 0
  const k = rigidity / rest
  const viscous = k * rope.dampingTime
  return active/dt * Math.max(0, (k * Math.max(0,length-rest) + (k * active + viscous) * rate) /
    (1 + active * (k * active + viscous) * w))
}

export interface Strand { length: number; splices: number[] }

// Length includes knots; paid splice overlap is permanently tracked as used material.
export class CordStock {
  readonly coils: Strand[]
  overlap = 0

  constructor(length: number) { this.coils = [{ length, splices: [] }] }

  get free() { return this.coils.reduce((sum, coil) => sum + coil.length, 0) }

  cut(length: number): Strand | undefined {
    if (!Number.isFinite(length) || length <= 0) return
    const sorted = [...this.coils].sort((a,b) => a.length - b.length)
    const source = sorted.find(c => c.length >= length)
    if (!source) return
    const cut = { length, splices: source.splices.filter(x => x <= length) }
    source.splices = source.splices.filter(x => x > length).map(x => x-length)
    source.length -= length
    if (source.length === 0) this.coils.splice(this.coils.indexOf(source), 1)
    return cut
  }

  recover(strand: Strand, broken: boolean, cutAt?: number) {
    if (broken) {
      const x = cutAt ?? strand.splices[0] ?? strand.length/2
      this.coils.push({ length:x, splices:strand.splices.filter(p => p < x) },
        { length:strand.length-x, splices:strand.splices.filter(p => p > x).map(p => p-x) })
      this.coils.splice(0,this.coils.length,...this.coils.filter(c => c.length > 0))
    } else this.coils.push(strand)
  }

  splice() {
    if (this.coils.length < 2) return false
    const [a,b] = [...this.coils].sort((x,y) => y.length - x.length)
    if (Math.min(a.length,b.length) <= rope.spliceOverlap/2) return false
    this.coils.splice(this.coils.indexOf(a), 1)
    this.coils.splice(this.coils.indexOf(b), 1)
    this.overlap += rope.spliceOverlap
    const seam = a.length - rope.spliceOverlap/2
    const splices = [...a.splices.map(p => Math.min(p,seam)), seam,
      ...b.splices.map(p => seam + Math.max(0,p-rope.spliceOverlap/2))]
    this.coils.push({ length: a.length+b.length-rope.spliceOverlap, splices })
    return true
  }
}
