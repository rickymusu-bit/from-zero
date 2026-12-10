import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Physics6DoFConstraint, LockConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { PhysicsConstraintAxis as Axis } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody'
import type { Scene } from '@babylonjs/core/scene'
import type { TrialObjects } from './objects'

const axes = [Axis.LINEAR_X, Axis.LINEAR_Y, Axis.LINEAR_Z, Axis.ANGULAR_X, Axis.ANGULAR_Y, Axis.ANGULAR_Z]

export function guide(
  scene: Scene, objects: TrialObjects, base: PhysicsBody, item: PhysicsBody,
  basePivot: Vector3, free: Axis | readonly Axis[], range?: readonly [number, number], collision = false,
) {
  const freeAxes = typeof free === 'number' ? [free] : free
  const limits = axes.filter(axis => !freeAxes.includes(axis)).map(axis => ({ axis, minLimit: 0, maxLimit: 0 }))
  if (range && typeof free === 'number') limits.push({ axis: free, minLimit: range[0], maxLimit: range[1] })
  const joint = new Physics6DoFConstraint({
    pivotA: basePivot, pivotB: Vector3.Zero(), axisA: Vector3.Right(), axisB: Vector3.Right(),
    perpAxisA: Vector3.Up(), perpAxisB: Vector3.Up(), collision,
  }, limits, scene)
  base.addConstraint(item, joint)
  objects.joint(joint)
  return joint
}

export function latch(scene: Scene, objects: TrialObjects, base: PhysicsBody, item: PhysicsBody, basePivot: Vector3) {
  const joint = new LockConstraint(basePivot, Vector3.Zero(), Vector3.Right(), Vector3.Right(), scene)
  base.addConstraint(item, joint)
  joint.isCollisionsEnabled = false
  objects.joint(joint)
  return joint
}
