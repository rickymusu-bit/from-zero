import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { soil, SoilGrid } from '../science/soil'
import { groundSurface, growthCeiling } from '../terrain/surface'
import { GroundPressure } from '../terrain/pressure'
import { Workforce } from '../labor/workforce'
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
  const grid = new SoilGrid(site.size,(x,z)=>{
    const edge=Math.max(0,Math.max(Math.abs(x),Math.abs(z))-7)
    return edge**2*(0.012+0.002*Math.sin(x*0.9+z))
  })
  const ground=groundSurface(scene,grid,art.soil)
  const target=site.destination, h=target.side/2
  const corners=[[-h,-h],[h,-h],[h,h],[-h,h],[-h,-h]]
  function border() {
    const points: Vector3[]=[]
    for (let k=0;k<4;k++) for (let j=0;j<12;j++) {
      const t=j/12, x=target.x+(1-t)*corners[k][0]+t*corners[k+1][0]
      const z=target.z+(1-t)*corners[k][1]+t*corners[k+1][1]
      points.push(new Vector3(x,grid.surface(x,z)+0.012,z))
    }
    return [...points,points[0]]
  }
  const mark=MeshBuilder.CreateDashedLines('Zona di destinazione',{
    points:border(),dashNb:96,dashSize:3,gapSize:1,updatable:true},scene)
  mark.color=Color3.FromHexString('#fff1be')
  mark.isPickable=false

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
  const connections = new Connections(scene,solver,site.ropeMeters,
    (a,b)=>grid.clearsSpan(a,b,site.materials.rope.diameter/2-0.001))
  const mobiles=[...pieces,...crew]
  const pressure=new GroundPressure(grid,ground.bodies,mobiles)
  const works=new Workforce(grid,crew,solver,pieces,connections)
  let batchTime=0, batchSteps=0
  const monitors = pieces.map(piece => ({ piece, measure: bearingMonitor(piece) }))
  const members = new Map(poles.flatMap(pole => pole.parts.map(p => [p,pole] as const)))
  let revision = 0
  let terminal = ''
  function step(dt: number, report: (m: string) => void) {
    if (terminal) return
    works.beforeStep(dt,report)
    connections.beforeStep(dt,report)
    solverStep(scene,dt)
    pressure.sample()
    connections.afterStep(dt,report)
    works.afterStep()
    for (const pole of poles) {
      if (pole.sample(dt)?.broken) {
        revision++
        report('Palo spezzato: capacità della sezione superata.')
      }
    }
    for (const { piece, measure } of monitors) {
      const reading = measure(dt,(connections.loads.get(piece) ?? 0) + (works.forces.get(piece) ?? 0))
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
    batchTime+=dt
    batchSteps++
    if (batchTime>=soil.batch-1e-8) {
      const ceiling=growthCeiling(grid,mobiles)
      pressure.settle(batchTime,batchSteps)
      works.advance(ceiling,report)
      grid.relax(batchTime,ceiling)
      if (ground.flush(mobiles)) {
        connections.updateGround(report)
        MeshBuilder.CreateDashedLines(mark.name,{points:border(),instance:mark},scene)
      }
      batchTime=0
      batchSteps=0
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
  return { grid, ground, pressure, works, pieces, crew, solver, surfacePoint, members, representative, connections, step,
    get revision() { return revision }, get terminal() { return terminal },
    dispose() { works.dispose(); connections.dispose(); poles.forEach(p => p.release()); mark.dispose(); owner.dispose(); ground.dispose() } }
}
export type Yard = ReturnType<typeof createYard>
