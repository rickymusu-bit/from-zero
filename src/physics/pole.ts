import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { LockConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import type { Scene } from '@babylonjs/core/scene'
import { poleDemand } from '../science/materials'
import { rigidPiece } from '../world/rigid-piece'
import type { Piece } from '../world/scenario'
import type { RigidBodies } from './objects'
import { readReaction } from './reaction'

export function makePole(scene: Scene, owner: RigidBodies, spec: Piece,
  pose?: { position: Vector3; rotation: Quaternion }) {
  const g = spec.geometry
  if (g.kind !== 'wood') throw new Error('Sezione di legno richiesta.')
  const rotation = pose?.rotation ?? Quaternion.RotationAxis(Vector3.Forward(), Math.PI/2)
  const center = pose?.position ?? new Vector3(spec.x, g.diameter/2, spec.z)
  const arm = g.length/4
  const parts = [-1,1].map((sign,i) => {
    const offset = new Vector3(0, sign*arm, 0).applyRotationQuaternion(rotation)
    const p = rigidPiece(scene, owner, { ...spec, id: spec.id+'-'+i, label: spec.label+' · '+(i+1),
      geometry: { ...g, length: g.length/2 } }, { position: center.add(offset), rotation })
    return p
  })
  const assembly = { id: spec.id, label: spec.label, mass: parts[0].mass + parts[1].mass }
  for (const p of parts) p.assembly = assembly
  const joint = new LockConstraint(new Vector3(0,arm,0), new Vector3(0,-arm,0), Vector3.Up(), Vector3.Up(), scene)
  parts[0].body.addConstraint(parts[1].body, joint)
  joint.isCollisionsEnabled = false
  let intact = true
  let filtered = 0
  let reading = { axial: 0, shear: 0, bending: 0, torque: 0, utilization: 0, broken: false }

  function release() {
    if (!intact) return
    joint.dispose()
    intact = false
    for (const p of parts) p.assembly = undefined
  }

  return { parts, release, get reading() { return reading }, get intact() { return intact },
    sample(dt: number) {
      if (!intact) return
      const { force, moment } = readReaction(scene, joint, dt)
      const axis = Vector3.Up().applyRotationQuaternion(parts[0].mesh.rotationQuaternion!)
      // Native impulse is the constraint action on the child (positive half).
      const axial = -Vector3.Dot(force, axis)
      const torque = Vector3.Dot(moment, axis)
      const bending = moment.subtract(axis.scale(torque)).length()
      const shear = force.add(axis.scale(axial)).length()
      const demand = poleDemand(g.diameter, g.length, axial, shear, bending, torque)
      filtered += (demand.utilization-filtered) * (-Math.expm1(-dt/0.04))
      if (filtered >= 1) release()
      reading = { axial, shear, bending, torque, utilization: filtered, broken: !intact }
      return reading
    } }
}
