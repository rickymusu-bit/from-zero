import type { Scene } from '@babylonjs/core/scene'
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import type { PhysicsConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { HavokPhysicsWithBindings } from '@babylonjs/havok'

// Version-pinned bridge verified by the suspended-weight and simply-supported beam tests.
export function readReaction(scene: Scene, joint: PhysicsConstraint, dt: number) {
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as HavokPlugin
  const native: HavokPhysicsWithBindings = plugin._hknp
  const [result, linear, angular] = native.HP_Constraint_GetAppliedImpulses(joint._pluginData[0])
  if (result !== native.Result.RESULT_OK) throw new Error('Reazione Havok indisponibile.')
  return { force: Vector3.FromArray(linear).scale(1/dt), moment: Vector3.FromArray(angular).scale(1/dt) }
}
