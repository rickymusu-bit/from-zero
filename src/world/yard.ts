import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import type { Scene } from '@babylonjs/core/scene'
import { RigidBodies } from '../physics/objects'
import { Connections } from '../physics/connections'
import { bearingMonitor } from '../physics/bearing'
import { solverStep } from '../physics/step'
import { makePole } from '../physics/pole'
import { rigidPiece, pieceIdentity } from './rigid-piece'
import type { RigidPiece } from './rigid-piece'
import { site, initialPieces } from './scenario'
import type { appearance } from './appearance'

export function createYard(scene: Scene, art: ReturnType<typeof appearance>) {
  const owner = new RigidBodies(scene)
  const ground = MeshBuilder.CreateGround('Suolo', { width: site.size, height: site.size, subdivisions: 48 }, scene)
  const positions = ground.getVerticesData(VertexBuffer.PositionKind)!
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i+2]
    const edge = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 7)
    positions[i+1] = edge * edge * (0.03 + 0.014*Math.sin(x*0.9 + z))
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, ground.getIndices()!, normals)
  ground.setVerticesData(VertexBuffer.PositionKind, positions)
  ground.setVerticesData(VertexBuffer.NormalKind, normals)
  ground.refreshBoundingInfo()
  owner.add(ground, 0, site.materials.soil.friction, PhysicsShapeType.MESH)
  ground.material = art.soil
  ground.receiveShadows = true

  const target = site.destination
  const h = target.side/2
  const mark = MeshBuilder.CreateDashedLines('Zona di destinazione', {
    points: [[-h,-h], [h,-h], [h,h], [-h,h], [-h,-h]].map(([x,z]) => new Vector3(target.x+x, 0.008, target.z+z)),
    dashNb: 40, dashSize: 3, gapSize: 1 }, scene)
  mark.color = Color3.FromHexString('#fff1be')
  mark.isPickable = false

  const poles: ReturnType<typeof makePole>[] = []
  const pieces = initialPieces().flatMap(spec => {
    if (spec.geometry.kind === 'stone') return [rigidPiece(scene, owner, spec)]
    const pole = makePole(scene, owner, spec)
    poles.push(pole)
    return pole.parts
  })
  for (const p of pieces) {
    p.mesh.material = art[p.spec.geometry.kind]
    p.mesh.receiveShadows = true
  }

  // Compact kneeling figures. One convex body per worker receives the reaction.
  const profile = [[0,-0.46],[0.22,-0.46],[0.24,-0.31],[0.16,-0.2],[0.19,0.07],[0.21,0.15],
    [0.09,0.2],[0.12,0.23],[0.13,0.34],[0.15,0.35],[0.13,0.4],[0.08,0.46],[0,0.46]]
  const crew = site.workers.map(([x,z], i) => {
    const mesh = MeshBuilder.CreateLathe(`Operaio ${i+1}`, { shape: profile.map(([r,y]) => new Vector3(r,y,0)), tessellation: 14 }, scene)
    const vertices = mesh.getVerticesData(VertexBuffer.PositionKind)!
    const colors: number[] = []
    for (let i = 1; i < vertices.length; i += 3) {
      const y = vertices[i]
      const tint = y > 0.34 ? '#dda659' : y > 0.19 ? '#ab7759' : y > -0.2 ? '#4b7473' : '#414f50'
      colors.push(...Color3.FromHexString(tint).asArray(), 1)
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    mesh.position.set(x, 0.46, z)
    mesh.material = art.crew
    return owner.add(mesh, site.push.mass, 0.65, PhysicsShapeType.CONVEX_HULL)
  })
  const solver = scene.getPhysicsEngine() as PhysicsEngine
  const connections = new Connections(scene,solver,site.ropeMeters)
  const monitors = pieces.map(piece => ({ piece, measure: bearingMonitor(piece) }))
  const members = new Map(poles.flatMap(pole => pole.parts.map(p => [p,pole] as const)))
  let revision = 0
  let terminal = ''
  function step(dt: number, report: (m: string) => void, pushed?: RigidPiece, pushN = 0) {
    if (terminal) return
    connections.beforeStep(dt,report)
    solverStep(scene,dt)
    connections.afterStep(dt,report)
    for (const pole of poles) {
      if (pole.sample(dt)?.broken) {
        revision++
        report('Palo spezzato: capacità della sezione superata.')
      }
    }
    for (const { piece, measure } of monitors) {
      const reading = measure(dt,(connections.loads.get(piece) ?? 0) + (pushed === piece ? pushN : 0))
      const pole = members.get(piece)
      if (reading.unresolved && !reading.failed) {
        terminal = 'Carico locale oltre il campo verificabile della semitrave.'
      }
      if (!reading.failed) continue
      if (pole?.intact) {
        pole.release()
        revision++
        report('Palo ceduto per schiacciamento o urto.')
      } else {
        terminal = piece.spec.geometry.kind === 'stone' ? 'Pietra danneggiata in modo critico.' :
          'Frammento schiacciato: limite del modello di frammentazione.'
      }
    }
  }
  function nearestWorker(point: Vector3) {
    return crew.reduce((a,b) => Vector3.DistanceSquared(a.mesh.position, point) <= Vector3.DistanceSquared(b.mesh.position, point) ? a : b)
  }
  function surfacePoint(p: RigidPiece) {
    const worker = nearestWorker(p.mesh.position)
    // The accessible side is the default for keyboard/list selection.
    const hit = solver.raycast(worker.mesh.position, p.mesh.position, { ignoreBody: worker.body })
    if (hit.body === p.body) return hit.hitPointWorld.clone()
    const g = p.spec.geometry
    const side = g.kind === 'wood' ? new Vector3(g.diameter/2, 0, 0) : new Vector3(0,g.height/2,0)
    return Vector3.TransformCoordinates(side, p.mesh.computeWorldMatrix(true))
  }
  function representative(id: string) {
    const group = pieces.filter(p => pieceIdentity(p).id === id)
    const distance = (p: RigidPiece) => Vector3.DistanceSquared(p.mesh.position, nearestWorker(p.mesh.position).mesh.position)
    return group.reduce((a,b) => distance(a) <= distance(b) ? a : b)
  }
  return { pieces, crew, solver, surfacePoint, members, representative, connections, step,
    get revision() { return revision }, get terminal() { return terminal },
    dispose() { connections.dispose(); poles.forEach(p => p.release()); mark.dispose(); owner.dispose() } }
}
export type Yard = ReturnType<typeof createYard>
