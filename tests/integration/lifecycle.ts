import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { createRuntime } from '../../src/physics/runtime'
import { solverStep } from '../../src/physics/step'
import { createYard } from '../../src/world/yard'
import { appearance } from '../../src/world/appearance'
import { STEP } from '../../src/physics/clock'

const runtime = await createRuntime(document.querySelector('canvas')!)
const { scene } = runtime
const art = appearance(scene)
const engine = scene.getPhysicsEngine() as PhysicsEngine
const counts = []
for (let i=0; i<5; i++) {
  const yard = createYard(scene, art)
  const initial = yard.pieces[0].mesh.position.y
  solverStep(scene, STEP)
  const live = engine.getBodies().length
  yard.dispose()
  counts.push({ initial, live, disposed: engine.getBodies().length, meshes: scene.meshes.length })
}
runtime.dispose()
document.querySelector('output')!.textContent = JSON.stringify(counts)
