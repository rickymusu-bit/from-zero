import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { RigidBodies } from '../../src/physics/objects'
import { createRuntime } from '../../src/physics/runtime'
import { solverStep } from '../../src/physics/step'
import { rigidPiece } from '../../src/world/rigid-piece'
import { initialPieces, site } from '../../src/world/scenario'

const runtime = await createRuntime(document.querySelector('canvas')!)
const { scene } = runtime
const dt = Number(new URLSearchParams(location.search).get('dt')) || 1/60
scene.getPhysicsEngine()!.setTimeStep(dt)
const bodies = new RigidBodies(scene)
const v = (x: number, y: number, z = 0) => new Vector3(x,y,z)
const stone = initialPieces()[0]
const pole = initialPieces()[1]
const tick = () => solverStep(scene, dt)
const step = (s: number) => { for (let i=0; i<Math.round(s/dt); i++) tick() }
function ramp(degrees: number, x: number, wood = false) {
  const angle = degrees*Math.PI/180
  const rotate = Quaternion.RotationAxis(Vector3.Forward(), angle)
  const normal = v(-Math.sin(angle), Math.cos(angle))
  const plane = MeshBuilder.CreateBox('pente', { width: 18, height: 0.4, depth: 4 }, scene)
  plane.rotationQuaternion = rotate
  plane.position = v(x, 0).subtract(normal.scale(0.2))
  bodies.add(plane, 0, site.materials.soil.friction)
  // Rotate a complete scenario shape and its collider together before body creation.
  const g = wood ? pole.geometry : stone.geometry
  const half = (g.kind === 'wood' ? g.diameter : g.height)/2
  const { body, mesh } = rigidPiece(scene, bodies, wood ? pole : stone, {
    position: v(x,0).add(normal.scale(half)),
    rotation: wood ? rotate.multiply(Quaternion.RotationAxis(Vector3.Right(), Math.PI/2)) : rotate,
  })
  const start = mesh.position.clone()
  return () => ({ travel: Vector3.Distance(start, mesh.position), omega: body.getAngularVelocity().z, speed: body.getLinearVelocity().length() })
}

function lever(x: number) {
  bodies.box('fulcro', v(x, 0.3), v(0.10, 0.6, 0.3), 0)
  return rigidPiece(scene, bodies, pole, { position: v(x,0.66), rotation: Quaternion.RotationAxis(Vector3.Forward(), Math.PI/2) })
}
const low = ramp(25, -30)
const high = ramp(34, 30)
const rolling = ramp(10, 60, true)
const drop = rigidPiece(scene, bodies, stone, { position: v(90,3), rotation: Quaternion.Identity() })
bodies.box('suolo', v(90,-0.5), v(15,1,15), 0)
const left = lever(0)
const right = lever(7)
const readEnd = (rod: typeof left) => Vector3.TransformCoordinates(v(0,0.9), rod.mesh.computeWorldMatrix(true)).y
step(0.5)
const dropAtHalf = drop.mesh.position.y
const y0 = readEnd(left), y1 = readEnd(right)
for (let i=0; i<Math.round(0.15/dt); i++) {
  for (const [rod, arm] of [[left,0.9], [right,-0.9]] as const) {
    const point = Vector3.TransformCoordinates(v(0,-arm), rod.mesh.computeWorldMatrix(true))
    rod.body.applyImpulse(v(0,-80*dt), point)
  }
  tick()
}
const ends = [readEnd(left)-y0, readEnd(right)-y1]
step(0.35)
const atOneSecond = { low: low(), high: high(), rolling: rolling(), impactTransient: drop.mesh.position.y }
step(2)
const measurements = { dt, dropAtHalf, ...atOneSecond, rest: drop.mesh.position.y,
  restSpeed: drop.body.getLinearVelocity().length(), ends }
document.querySelector('output')!.textContent = JSON.stringify(measurements)
bodies.dispose()
runtime.dispose()
