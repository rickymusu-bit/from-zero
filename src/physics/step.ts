import type { Scene } from '@babylonjs/core/scene'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'

// The caller owns the clock. Rendering must keep scene.physicsEnabled = false.
export function solverStep(scene: Scene, dt: number) {
  const engine = scene.getPhysicsEngine() as PhysicsEngine
  engine.getPhysicsPlugin().executeStep(dt, engine.getBodies())
}
