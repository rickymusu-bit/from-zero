import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { createRuntime } from '../../src/physics/runtime'
import { Connections } from '../../src/physics/connections'
import { RigidBodies } from '../../src/physics/objects'
import { solverStep } from '../../src/physics/step'
import { soil, SoilGrid } from '../../src/science/soil'
import { groundSurface, growthCeiling } from '../../src/terrain/surface'
import { GroundPressure } from '../../src/terrain/pressure'
import { rigidPiece } from '../../src/world/rigid-piece'
import { makePole } from '../../src/physics/pole'
import { trenchSeat } from '../../src/terrain/embedment'

const runtime=await createRuntime(document.querySelector('canvas')!)
const {scene}=runtime
const dt=Number(new URLSearchParams(location.search).get('dt'))||1/60
const engine=scene.getPhysicsEngine() as PhysicsEngine
engine.setTimeStep(dt)
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const objects=new RigidBodies(scene)
const grid=new SoilGrid(12,(_x,z)=>z>2 ? Math.min(0.35,Math.abs(z-3)*0.55) : 0)
const ground=groundSurface(scene,grid)
const network=new Connections(scene,engine,80,(a,b)=>grid.clearsSpan(a,b,0.005))
const plate=(name:string,x:number,z:number,width:number)=>objects.box(name,v(x,0.12,z),v(width,0.24,width),1000)
const small=plate('stretto',2.5,-2,0.25), large=plate('largo',-2.5,-2,1)
const block=objects.box('monolite',v(-2,0.16,0),v(3,0.32,0.4),1000)
const pole=makePole(scene,objects,{id:'legno',label:'Palo',geometry:{kind:'wood',diameter:0.18,length:2},x:0,z:3})
const second=makePole(scene,objects,{id:'legno-libero',label:'Palo',geometry:{kind:'wood',diameter:0.18,length:2},x:3,z:3})
const mobiles=[small,large,block,...pole.parts,...second.parts]
const pressure=new GroundPressure(grid,ground.bodies,mobiles)
const ticks=Math.round(soil.batch/dt)
const rebuildTimes:number[]=[]
function flush() {
  const started=performance.now(), tiles=ground.flush(mobiles)
  if (tiles) rebuildTimes.push(performance.now()-started)
  return tiles
}
let frame=0, qSmall=0,qLarge=0,firstSmall=0,firstLarge=0
function advance(seconds:number,force=0,overload=0) {
  for (let j=0;j<Math.round(seconds/dt);j++) {
    if (force) for (const p of pole.parts) p.body.applyImpulse(v(0,0,force*dt/2),p.mesh.position)
    if (overload) for (const p of second.parts) p.body.applyImpulse(v(0,0,overload*dt/2),p.mesh.position)
    solverStep(scene,dt)
    pole.sample(dt)
    second.sample(dt)
    pressure.sample()
    if (++frame%ticks===0) {
      pressure.settle(ticks*dt,ticks)
      qSmall=Math.max(qSmall,pressure.readings.get(grid.index(2.5,-2))??0)
      qLarge=Math.max(qLarge,pressure.readings.get(grid.index(-2.5,-2))??0)
      if (frame===ticks) {firstSmall=qSmall;firstLarge=qLarge}
      grid.relax(ticks*dt,growthCeiling(grid,mobiles))
      flush()
    }
  }
}
try {
  advance(3)
  const seat=trenchSeat(grid,pole.parts[0])!
  const startZ=pole.parts[0].mesh.position.z
  const rest=block.mesh.position.y,smallY=small.mesh.position.y,largeY=large.mesh.position.y
  advance(0.5,2)
  const held=Math.abs(pole.parts[0].mesh.position.z-startZ)
  const anchorFloor=grid.index(pole.parts[0].mesh.position.x,startZ)
  const capacityBefore=seat.transverseLimit
  for (let i=0;i<grid.mass.length;i++) {
    if (grid.z(i)>=startZ-0.01 && grid.z(i)<=4.5 && Math.abs(grid.x(i))<=1.5 && i!==anchorFloor)
      grid.dig(i,Math.max(0,grid.height(i))*grid.area[i]*grid.density(i))
  }
  flush()
  const capacityAfter=trenchSeat(grid,pole.parts[0])!.transverseLimit
  advance(0.9,100,260)
  const pullout=second.parts[0].mesh.position.z-3
  const travel=pole.parts[0].mesh.position.z-startZ
  let excavated=0
  for (let i=0;i<grid.mass.length;i++) if (Math.abs(grid.x(i)+2)<=2 && Math.abs(grid.z(i))<=0.75) {
    excavated+=grid.dig(i,0.32*grid.area[i]*grid.density(i))
  }
  const motion=block.body.getLinearVelocity().clone()
  flush()
  const jump=Vector3.Distance(motion,block.body.getLinearVelocity())
  advance(1.5)
  const fallen=block.mesh.position.y
  // Asymmetric ramp straddling a tile boundary at x=0, paid for by excavation.
  const nodes=[-1,1].map(side=>{
    const p=rigidPiece(scene,objects,{id:'sponda'+side,label:'Estremità',x:2.2*side,z:-4,
      geometry:{kind:'stone',length:1,width:0.3,height:0.28}})
    return {piece:p, local:v(-0.5*side,0,0)}
  })
  const line=network.attach('rope',nodes,0.03)
  let left=excavated
  for (let i=0;i<grid.mass.length;i++) if (Math.abs(grid.x(i))<=1 && grid.z(i)>=-5 && grid.z(i)<=-3) {
    left-=grid.deposit(i,Math.min(left,(grid.z(i)+5)*0.2*grid.area[i]*soil.looseDensity))
  }
  const rebuild=flush()
  network.updateGround(()=>{})
  const blockedLine=!network.links.has(line.id), recovered=network.stock.free
  let rayError=0
  for (const x of [-0.27,-0.002,0,0.002,0.19]) for (const z of [-4.7,-4.1,-3.6]) {
    const hit=engine.raycast(v(x,3,z),v(x,-2,z))
    if (!hit.hasHit || !ground.bodies.has(hit.body!)) throw Error('Raggio fuori dalla superficie')
    rayError=Math.max(rayError,Math.abs(hit.hitPointWorld.y-grid.surface(x,z)))
  }
  const rampBlock=objects.box('pietra sulla rampa',v(0,0.9,-4.1),v(0.3,0.2,0.3),12,0.55)
  const roller=rigidPiece(scene,objects,{
    id:'rullo',label:'Rullo',x:0.65,z:-4.1,geometry:{kind:'wood',length:0.34,diameter:0.12},
  },{position:v(0.65,grid.surface(0.65,-4.1)+0.062,-4.1),rotation:Quaternion.RotationAxis(Vector3.Forward(),Math.PI/2)})

  for (let j=0;j<Math.round(0.8/dt);j++) solverStep(scene,dt)
  const rollTravel=-4.1-roller.mesh.position.z,rollSpeed=roller.body.getAngularVelocity().length()
  const rampY=rampBlock.mesh.position.y
  rebuildTimes.sort((a,b)=>a-b)
  const medianMs=rebuildTimes[Math.floor(rebuildTimes.length*0.5)],p95Ms=rebuildTimes[Math.floor(rebuildTimes.length*0.95)]
  document.querySelector('output')!.textContent=JSON.stringify({dt,rest,smallY,largeY,qSmall,qLarge,firstSmall,firstLarge,held,
    depth:seat.depth,capacityBefore,capacityAfter,travel,blockedLine,recovered,pullout,rollTravel,rollSpeed,jump,fallen,rayError,rebuild,rampY,medianMs,p95Ms})
} catch (error) {document.querySelector('output')!.textContent=JSON.stringify({error:String(error)})}
finally {network.dispose();second.release();pole.release();objects.dispose();ground.dispose();runtime.dispose()}
