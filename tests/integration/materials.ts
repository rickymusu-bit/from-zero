import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { createRuntime } from '../../src/physics/runtime'
import { solverStep } from '../../src/physics/step'
import { RigidBodies } from '../../src/physics/objects'
import { bearingMonitor } from '../../src/physics/bearing'
import { makePole } from '../../src/physics/pole'
import { Connections } from '../../src/physics/connections'
import { rigidPiece } from '../../src/world/rigid-piece'
import { initialPieces } from '../../src/world/scenario'
import { axialRigidity } from '../../src/science/cordage'
import { section, materials } from '../../src/science/materials'
import { ropeEyes, ropeKinematics } from '../../src/physics/rope-path'

const runtime = await createRuntime(document.querySelector('canvas')!)
const { scene } = runtime
const engine = scene.getPhysicsEngine() as PhysicsEngine
const dt = Number(new URLSearchParams(location.search).get('dt')) || 1/60
engine.setTimeStep(dt)
const v = (x: number,y: number,z = 0) => new Vector3(x,y,z)
const tick = () => solverStep(scene,dt)
const owner = new RigidBodies(scene)
const net = new Connections(scene,engine,80)
const logs: string[] = []
const report = (m: string) => logs.push(m)
const spec = initialPieces()[0]
const stone = (id: string, x: number, y: number) => rigidPiece(scene,owner,{...spec,id},{
  position:v(x,y), rotation:Quaternion.Identity(),
})
function route() {
  const a = stone('a',-4,9), guide = stone('g',0,7), b = stone('b',4,9)
  const nodes = [{piece:a,local:v(1.5,0,0.12)}, {piece:guide,local:v(0,0.16)}, {piece:b,local:v(-1.5,0,0.12)}]
  const link = net.attach('rope',nodes,0)
  a.body.setLinearVelocity(v(-0.5,0))
  b.body.setLinearVelocity(v(0.5,0))
  const k = ropeKinematics(nodes,ropeEyes(nodes))
  net.beforeStep(dt,report)
  const expected = k.gradients[1].scale(-link.tension*dt/guide.mass)
  const guideError = guide.body.getLinearVelocity().subtract(expected).length()
  const momentum = [a,b,guide].reduce((sum,p) => sum.add(p.body.getLinearVelocity().scale(p.mass)),Vector3.Zero()).length()
  const guideRise = guide.body.getLinearVelocity().y
  const torque = a.body.getAngularVelocity().length()
  const measuredT = link.tension
  net.release(link.id)
  return { guideError,momentum,guideRise,torque,measuredT }
}
function ropeTest() {
  const a = stone('end-a',20,8)
  const b = rigidPiece(scene,owner,{...spec,id:'end-b'},{position:v(20,8,2.4),rotation:Quaternion.Identity()})
  const ends = [{piece:a,local:v(0,0,0.2)}, {piece:b,local:v(0,0,-0.2)}]
  const link = net.attach('rope',ends,0.08)
  a.body.setLinearVelocity(v(0,0,-0.25))
  b.body.setLinearVelocity(v(0,0,0.25))
  net.beforeStep(dt,report)
  const slackT = link.tension
  let peak = 0, peakEnergy = 0
  for (let i=0; i<Math.round(0.6/dt); i++) {
    net.beforeStep(dt,report)
    tick()
    net.afterStep(dt,report)
    peak = Math.max(peak,link.tension)
    const relative = b.body.getLinearVelocity().subtract(a.body.getLinearVelocity())
    peakEnergy = Math.max(peakEnergy,0.25*a.mass*relative.lengthSquared()+0.5*axialRigidity/link.rest*Math.max(0,ropeKinematics(ends,ropeEyes(ends)).length-link.rest)**2)
  }
  const survived = net.links.has(link.id)
  // An imposed separation velocity supplies the overload in this lab fixture.
  a.body.setLinearVelocity(v(0,0,-1.2))
  b.body.setLinearVelocity(v(0,0,1.2))
  for (let i=0; i<Math.round(0.8/dt) && net.links.has(link.id); i++) {
    net.beforeStep(dt,report); tick(); net.afterStep(dt,report)
  }
  const broke = !net.links.has(link.id) && logs.some(m => m.includes('rotta a'))
  const a2 = stone('coperta-a',40,8), b2 = stone('coperta-b',48,8)
  stone('ostacolo',44,8)
  let air = false
  try { net.attach('rope',[{piece:a2,local:v(6,0)}, {piece:b2,local:v(-1.5,0)}],0) } catch { air = true }
  let blocked = false
  try { net.attach('rope',[{piece:a2,local:v(1.5,0)}, {piece:b2,local:v(-1.5,0)}],0) } catch { blocked = true }
  return { slackT,peak,peakEnergy,survived,broke,blocked,air,available:net.stock.free }
}

function parallelTest() {
  const a = stone('rete-a',150,7)
  const b = rigidPiece(scene,owner,{...spec,id:'rete-b'},{position:v(150,7,2.4),rotation:Quaternion.Identity()})
  const links = [-0.6,0.6].map(x => net.attach('rope',[
    {piece:a,local:v(x,0,0.2)},{piece:b,local:v(x,0,-0.2)}],0))
  a.body.setLinearVelocity(v(0,0,-0.1))
  b.body.setLinearVelocity(v(0,0,0.1))
  let maxEnergy = 0, loaded = false
  for (let i=0; i<Math.round(0.7/dt); i++) {
    net.beforeStep(dt,report); tick(); net.afterStep(dt,report)
    loaded ||= links.every(l => l.tension > 50)
    const relative = b.body.getLinearVelocity().subtract(a.body.getLinearVelocity())
    const spin = [a,b].reduce((sum,p) => {
      const w = p.body.getAngularVelocity().applyRotationQuaternion(p.mesh.rotationQuaternion!.conjugate())
      return sum + 0.5*(w.x*w.x*p.inertia[0]+w.y*w.y*p.inertia[1]+w.z*w.z*p.inertia[2])
    },0)
    maxEnergy = Math.max(maxEnergy, a.mass*relative.lengthSquared()/4+spin+links[0].energy+links[1].energy)
  }
  const bothIntact = links.every(l => net.links.has(l.id))
  links.forEach(l => net.release(l.id))
  return { maxEnergy,loaded,bothIntact }
}

function structuralTest() {
  const g = { kind:'wood' as const,length:4,diameter:0.12 }
  const spec = {id:'trave',label:'Trave',geometry:g,x:0,z:30}
  const rotation = Quaternion.RotationAxis(Vector3.Forward(),-Math.PI/2)
  const rod = makePole(scene,owner,spec,{ position:v(0,0.56,30),rotation })
  // Narrow, physical supports at x = ±1.8 m. A central load acts on both half sections.
  for (const x of [-1.8,1.8]) owner.box('appoggio',v(x,0.25,30),v(0.06,0.5,0.4),0)
  let moment = 0, samples = 0
  const F = 600
  for (let i=0; i<Math.round(1.5/dt); i++) {
    const mid = Vector3.Center(rod.parts[0].mesh.position,rod.parts[1].mesh.position)
    for (const p of rod.parts) p.body.applyImpulse(v(0,-F*dt/2),mid)
    tick()
    const sample = rod.sample(dt)!
    if (i*dt >= 1) { moment += sample.bending; samples++ }
  }
  const weightPerM = 2*rod.parts[0].mass*9.81/g.length
  const expectedMoment = F*3.6/4 + weightPerM*(3.6**2/8-0.2**2/2)
  let breakSpeed = 0, releaseJump = 0
  for (let i=0; i<Math.round(4/dt) && rod.intact; i++) {
    const mid = Vector3.Center(rod.parts[0].mesh.position,rod.parts[1].mesh.position)
    for (const p of rod.parts) p.body.applyImpulse(v(0,-0.5*(F + 4000*i*dt)*dt),mid)
    tick()
    const pre = rod.parts.map(p => p.body.getLinearVelocity())
    rod.sample(dt)
    if (!rod.intact) {
      breakSpeed = pre[0].length()
      releaseJump = Vector3.Distance(pre[0],rod.parts[0].body.getLinearVelocity())
    }
  }
  const flexuralBreak = !rod.intact
  for (let i=0; i<Math.round(1.5/dt); i++) tick()
  const endY = rod.parts[0].mesh.position.y
  const compression = makePole(scene,owner,{...spec,id:'asta'}, { position:v(0,20,45),rotation })
  const { inertia } = section(g.diameter)
  const pcr = Math.PI**2*materials.wood.modulus*inertia/(2*g.length)**2
  function squeeze(factor: number) {
    let last = 0
    for (let i=0; i<Math.round(0.5/dt) && compression.intact; i++) {
      const axis = Vector3.Up().applyRotationQuaternion(compression.parts[0].mesh.rotationQuaternion!)
      compression.parts.forEach((p,j) => p.body.applyImpulse(axis.scale((j ? -1 : 1)*factor*pcr*dt),p.mesh.position))
      tick()
      last = compression.sample(dt)!.axial
    }
    return last
  }
  const underLoad = squeeze(0.97), survived = compression.intact
  squeeze(1.05)
  const failed = !compression.intact
  const mass = compression.parts.reduce((sum,p) => sum+p.body.getMassProperties().mass!,0)
  compression.release()
  rod.release()
  return { moment:moment/samples,expectedMoment,flexuralBreak,breakSpeed,releaseJump,endY,pcr,underLoad,survived,failed,mass }
}
function lashTest() {
  const g = { kind:'wood' as const,length:2,diameter:0.12 }
  function wood(id: string,z: number) {
    return rigidPiece(scene,owner,{id,label:id,geometry:g,x:0,z},{position:v(0,8,z),rotation:Quaternion.Identity()})
  }
  const a = wood('p',70), b = wood('q',70.12)
  const nodes = [{piece:a,local:v(0,0,0.06)}, {piece:b,local:v(0,0,-0.06)}]
  const link = net.attach('lashing',nodes,0)
  const pull = (load: number) => {
    a.body.applyImpulse(v(0,0,-load*dt),a.mesh.position)
    b.body.applyImpulse(v(0,0,load*dt),b.mesh.position)
    tick()
    net.afterStep(dt,report)
    return link.tension
  }
  const load = pull(500)
  pull(2*link.capacity)
  return { load,broken:!net.links.has(link.id),free:net.stock.free }
}
function failureModes() {
  const x = stone('slip-a',90,8), y = stone('slip-b',95,8)
  const slip = net.attach('rope',[{piece:x,local:v(1.5,0)},{piece:y,local:v(-1.5,0)}],0)
  x.body.setLinearVelocity(v(-0.42,0)); y.body.setLinearVelocity(v(0.42,0))
  const p = stone('span-a',110,8), q = stone('span-b',118,8)
  const path = net.attach('rope',[{piece:p,local:v(1.5,0)},{piece:q,local:v(-1.5,0)}],0.1)
  const obstruction = rigidPiece(scene,owner,{...spec,id:'mobile'},{position:v(114,8,-1.4),rotation:Quaternion.Identity()})
  obstruction.body.setLinearVelocity(v(0,0,3))
  const drops = [0.18,3].map((h,i) => {
    const p = stone('drop'+i,130+i*5,h)
    owner.box('suolo',v(130+i*5,-0.5),v(4,1,2),0)
    return {measure:bearingMonitor(p),failed:false,peak:0}
  })
  for (let i=0; i<Math.round(1.2/dt); i++) {
    net.beforeStep(dt,report); tick(); net.afterStep(dt,report)
    for (const drop of drops) {
      const reading = drop.measure(dt,0)
      drop.failed ||= reading.failed
      drop.peak = Math.max(drop.peak,reading.impactEnergy)
    }
  }
  return { slip:!net.links.has(slip.id) && logs.some(m => m.includes('scivolata')),
    obstruction:!net.links.has(path.id) && logs.some(m => m.includes('ostruito')),
    drops:drops.map(({failed,peak}) => ({failed,peak})), available:net.stock.free }
}
try {
  const result = { route:route(),rope:ropeTest(),parallel:parallelTest(),beam:structuralTest(),lash:lashTest(),failures:failureModes(),logs }
  document.querySelector('output')!.textContent = JSON.stringify(result)
} catch (error) { document.querySelector('output')!.textContent = JSON.stringify({error:String(error)}) }
finally { net.dispose(); owner.dispose(); runtime.dispose() }
