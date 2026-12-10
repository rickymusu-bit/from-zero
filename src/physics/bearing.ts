import { PhysicsEventType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { materials, section, unresolvedLimit } from '../science/materials'
import type { RigidPiece } from '../world/rigid-piece'

// Each Havok event samples a contact, not a whole pressure distribution.
export function bearingMonitor(piece: RigidPiece) {
  let contactImpulse = 0
  let impact = 0
  let bearingImpulse = 0
  const g = piece.spec.geometry
  const area = g.kind === 'stone' ? 0.0025 : 0.10 * g.diameter**2
  const strength = g.kind === 'stone' ? materials.stone.compression : materials.wood.transverseCompression
  piece.body.setCollisionCallbackEnabled(true)
  piece.body.getCollisionObservable().add(e => {
    contactImpulse += Math.abs(e.impulse)
    if (e.type === PhysicsEventType.COLLISION_STARTED) impact = Math.max(impact,e.impulse)
    else bearingImpulse = Math.max(bearingImpulse,e.impulse)
  })
  let pressure = 0
  let sustained = 0
  return (dt: number, appliedLoad: number) => {
    sustained += (contactImpulse/dt + appliedLoad - sustained) * (-Math.expm1(-dt/0.08))
    pressure += (bearingImpulse/(dt*area)-pressure) * (-Math.expm1(-dt/0.08))
    // Impact energy proxy uses only the measured normal impulse and this body's mass.
    const impactEnergy = impact**2/(2*piece.mass)
    const impactLimit = g.kind === 'stone' ? 0.5*materials.stone.tension*area*0.02 :
      0.5*materials.wood.transverseCompression*section(g.diameter).area*0.02
    const failed = pressure > strength || impactEnergy > impactLimit
    const unresolved = g.kind === 'wood' && sustained > unresolvedLimit(g.diameter,g.length)
    contactImpulse = impact = bearingImpulse = 0
    return { failed, unresolved, pressure, impactEnergy }
  }
}
