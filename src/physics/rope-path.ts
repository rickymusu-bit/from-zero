import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { materials } from '../science/materials'
import type { Mobile } from '../terrain/surface'
import { applicationPoint, pointResponse } from './push'
import type { ContactSelection } from './push'

export function onSurface({ piece,local }: ContactSelection) {
  const g = piece.spec.geometry
  const tolerance = 0.003
  if (g.kind === 'stone') {
    const gaps = [Math.abs(local.x)-g.length/2, Math.abs(local.y)-g.height/2, Math.abs(local.z)-g.width/2]
    return Math.abs(Math.max(...gaps)) <= tolerance
  }
  const axial = Math.abs(local.y)-g.length/2
  const radial = Math.hypot(local.x,local.z)-g.diameter/2
  if (Math.abs(Math.max(axial,radial)) > tolerance) return false
  const innerCap = piece.assembly && axial >= -tolerance && radial < -tolerance &&
    ((local.y > 0) === piece.spec.id.endsWith('-0'))
  return !innerCap && Number.isFinite(axial+radial)
}

export function normalAt({ piece, local }: ContactSelection) {
  const g = piece.spec.geometry
  if (g.kind === 'wood') {
    if (Math.abs(local.y) > g.length/2 - 0.001) return new Vector3(0, Math.sign(local.y), 0)
    return new Vector3(local.x,0,local.z).normalize()
  }
  const axes = [local.x/(g.length/2), local.y/(g.height/2), local.z/(g.width/2)]
  const i = axes.map(Math.abs).indexOf(Math.max(...axes.map(Math.abs)))
  const normal = Vector3.Zero()
  if (i === 0) normal.x = Math.sign(local.x)
  else if (i === 1) normal.y = Math.sign(local.y)
  else normal.z = Math.sign(local.z)
  return normal
}

export function ropeEyes(nodes: readonly ContactSelection[]) {
  return nodes.map(node => {
    const normal = normalAt(node).applyRotationQuaternion(node.piece.mesh.rotationQuaternion!)
    return { point: applicationPoint(node).add(normal.scale(materials.rope.diameter/2)), normal }
  })
}

export type SpanClearance = (from: Vector3,to: Vector3)=>boolean
export function clearSpan(solver: PhysicsEngine, from: Vector3, to: Vector3, terrain?: SpanClearance) {
  if (terrain && !terrain(from,to)) return false
  return !solver.raycast(from,to).hasHit && !solver.raycast(to,from).hasHit
}

export function validPath(eyes: ReturnType<typeof ropeEyes>, solver: PhysicsEngine, terrain?: SpanClearance) {
  for (let i=1; i<eyes.length; i++) {
    const a = eyes[i-1], b = eyes[i]
    const axis = b.point.subtract(a.point)
    if (axis.length() < 0.025) return false
    axis.normalize()
    if (Vector3.Dot(a.normal, axis) < -0.02 || Vector3.Dot(b.normal, axis) > 0.02 ||
        !clearSpan(solver, a.point, b.point, terrain)) return false
  }
  return true
}

export function ropeKinematics(nodes: readonly ContactSelection[], eyes: ReturnType<typeof ropeEyes>, hand?: Mobile) {
  const gradients = eyes.map(() => Vector3.Zero())
  let length = 0
  for (let i=1; i<eyes.length; i++) {
    const span = eyes[i].point.subtract(eyes[i-1].point)
    length += span.length()
    span.normalize()
    gradients[i-1].subtractInPlace(span)
    gradients[i].addInPlace(span)
  }
  let rate = 0
  let inverseMass = 0
  // Sum gradients on each body before squaring (a returning line can visit it twice).
  const bodies = new Map<ContactSelection['piece'], { linear: Vector3; angular: Vector3 }>()
  nodes.forEach(({ piece }, i) => {
    const g = bodies.get(piece) ?? { linear: Vector3.Zero(), angular: Vector3.Zero() }
    g.linear.addInPlace(gradients[i])
    g.angular.addInPlace(Vector3.Cross(eyes[i].point.subtract(piece.mesh.position), gradients[i]))
    bodies.set(piece,g)
  })
  for (const [piece, g] of bodies) {
    rate += Vector3.Dot(g.linear, piece.body.getLinearVelocity()) + Vector3.Dot(g.angular, piece.body.getAngularVelocity())
    const local = g.angular.applyRotationQuaternion(piece.mesh.rotationQuaternion!.conjugate())
    const [ix,iy,iz] = piece.inertia
    inverseMass += g.linear.lengthSquared()/piece.mass + local.x**2/ix + local.y**2/iy + local.z**2/iz
  }
  if (hand) {
    const last=eyes.length-1, axis=gradients[last]
    const response=pointResponse(hand,eyes[last].point,axis)
    rate+=Vector3.Dot(axis,response.velocity)
    inverseMass+=response.inverseMass
  }
  return { length, rate, inverseMass, gradients }
}
