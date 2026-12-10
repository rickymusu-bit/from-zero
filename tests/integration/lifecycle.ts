import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { createRuntime } from '../../src/physics/runtime'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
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
  yard.connections.attach('rope',['palo-1','palo-2'].map(id => ({
    piece:yard.representative(id), local:new Vector3(0.06,0,0),
  })),0.06)
  for (let j=0; j<120; j++) yard.step(STEP,() => {})
  const links = yard.connections.links.size
  const terminal = yard.terminal
  const live = engine.getBodies().length
  yard.dispose()
  counts.push({ initial, live, links, terminal, disposed: engine.getBodies().length, meshes: scene.meshes.length })
}
runtime.dispose()
document.querySelector('output')!.textContent = JSON.stringify(counts)
