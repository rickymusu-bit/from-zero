import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody'
import { LockConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { PhysicsActivationControl, PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { PhysicsShapeHeightField } from '@babylonjs/core/Physics/v2/physicsShape'
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import type { HavokPhysicsWithBindings } from '@babylonjs/havok'
import { RigidBodies } from '../../src/physics/objects'
import { createRuntime } from '../../src/physics/runtime'
import { solverStep } from '../../src/physics/step'

async function probe(dt: number) {
  const runtime = await createRuntime(document.querySelector('canvas')!)
  const { scene } = runtime
  const engine = scene.getPhysicsEngine()!
  engine.setTimeStep(dt)
  const plugin = engine.getPhysicsPlugin() as HavokPlugin
  const objects = new RigidBodies(scene)
  const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
  const step = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) solverStep(scene, dt)
  }
  try {
    const field = new PhysicsBody(new TransformNode('suolo', scene), PhysicsMotionType.STATIC, false, scene)
    const heights = new Float32Array(121 * 121)
    const build = () => new PhysicsShapeHeightField(24, 24, 121, 121, heights, scene)
    const initial = build()
    field.shape = initial
    const block = objects.box('pietra', v(0, 2), v(3, 0.32, 0.4), 1000)
    let impact = 0
    block.body.setCollisionCallbackEnabled(true)
    block.body.getCollisionObservable().add(e => { impact = Math.max(impact, e.impulse) })
    const filtered = objects.box('filtrato', v(4, 1), Vector3.One(), 1)
    filtered.body.shape!.filterCollideMask = 0
    const light = objects.box('appoggio', v(-5, 0.1), v(3, 0.2, 1), 10)
    const heavy = objects.box('carico', v(-5, 0.5), v(2, 0.4, 0.4), 1000)
    // Light rigid surrogate for a possible rope segment. Its thickness is held
    // fixed to isolate mass ratio from thin-shape collision tolerances.
    objects.box('segmento leggero', v(-9, 0.1), v(3, 0.2, 1), 0.2)
    const extremeLoad = objects.box('carico estremo', v(-9, 0.5), v(2, 0.4, 0.4), 1000)
    const pivot = objects.box('fisso', v(7, 4), Vector3.One(), 0)
    const suspended = objects.box('vincolato', v(7, 3), Vector3.One(), 10)
    const joint = new LockConstraint(v(0,-1), Vector3.Zero(), Vector3.Right(), Vector3.Right(), scene)
    pivot.body.addConstraint(suspended.body, joint)
    objects.joint(joint)
    const free = objects.box('sforzo', v(3, 5), Vector3.One(), 2)
    free.body.setMassProperties({ mass: 2, inertia: Vector3.One().scale(1 / 6) })
    free.body.setAngularDamping(0)
    free.body.setLinearDamping(0)
    free.body.applyForce(v(0, 12), free.mesh.position.add(v(0.5, 0)))
    solverStep(scene, dt)
    const omega = free.body.getAngularVelocity().z
    const vy = free.body.getLinearVelocity().y
    // Native handle access is confined to this version-pinned API experiment.
    const native: HavokPhysicsWithBindings = plugin._hknp
    const [, impulse] = native.HP_Constraint_GetAppliedImpulses(joint._pluginData[0])
    step(3)
    const rest = block.mesh.position.y
    const massRatio = heavy.body.getMassProperties().mass! / light.body.getMassProperties().mass!
    const extremeHeight = extremeLoad.mesh.position.y
    const supported = heavy.mesh.position.y
    const sleeping = native.HP_Body_GetActivationState(block.body._pluginData.hpBodyId)[1] === native.ActivationState.INACTIVE
    heights.fill(-0.5)
    step(0.25)
    const afterEdit = block.mesh.position.y
    const times = []
    let current = initial
    for (let i = 0; i < 12; i++) {
      const start = performance.now()
      const next = build()
      field.shape = next
      current.dispose()
      current = next
      times.push(performance.now() - start)
    }
    plugin.setActivationControl(block.body, PhysicsActivationControl.ALWAYS_ACTIVE)
    step(1)
    const lowered = block.mesh.position.y
    plugin.setActivationControl(block.body, PhysicsActivationControl.SIMULATION_CONTROLLED)
    return { dt, omega, vy, impact, massRatio, supported, extremeHeight, filtered: filtered.mesh.position.y,
      rest, afterEdit, lowered, sleeping, jointImpulse: impulse[1], jointY: suspended.mesh.position.y,
      rebuildMedianMs: times.sort((a,b) => a-b)[6] }
  } finally { objects.dispose(); runtime.dispose() }
}

document.querySelector('#ready')!.textContent = JSON.stringify(await probe(Number(new URLSearchParams(location.search).get('dt')) || 1/60))
