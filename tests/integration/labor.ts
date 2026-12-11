import { Matrix,Vector3 } from '@babylonjs/core/Maths/math.vector'
import { createRuntime } from '../../src/physics/runtime'
import { appearance } from '../../src/world/appearance'
import { createYard } from '../../src/world/yard'
import { pieceIdentity } from '../../src/world/rigid-piece'
import { canReach,applicationPoint,nearFace } from '../../src/physics/push'

const runtime=await createRuntime(document.querySelector('canvas')!)
const dt=Number(new URLSearchParams(location.search).get('dt'))||1/60
runtime.scene.getPhysicsEngine()!.setTimeStep(dt)
const art=appearance(runtime.scene)
let y=createYard(runtime.scene,art)
const logs:string[]=[]
let peakPower=0
function run(s:number,observe?:()=>void) {
  for(let n=0;n<Math.round(s/dt);n++) {
    y.step(dt,m=>logs.push(m));observe?.()
    peakPower=Math.max(peakPower,...y.works.efforts.map(e=>e.power))
    if (y.terminal) throw Error(y.terminal)
  }
}
function fresh(){y.dispose();y=createYard(runtime.scene,art)}
function facing(i:number,id:string) {
  const worker=y.crew[i],parts=y.pieces.filter(p=>pieceIdentity(p).id===id)
  const choices=parts.map(piece=>{
    const hit=nearFace(worker,piece,y.solver)
    return hit?{piece,local:Vector3.TransformCoordinates(hit,Matrix.Invert(piece.mesh.computeWorldMatrix(true)))}:undefined
  }).filter(c=>c!==undefined).filter(c=>canReach(worker,c,y.solver))
  choices.sort((a,b)=>Vector3.Distance(applicationPoint(a),worker.mesh.position)-Vector3.Distance(applicationPoint(b),worker.mesh.position))
  if (!choices[0]) throw Error('Punto non raggiunto: '+i+' '+id+' '+JSON.stringify(worker.mesh.position.asArray()))
  return choices[0]
}
function momentum() {
  return [...y.pieces,...y.crew].reduce((sum,p)=>sum.add(p.body.getLinearVelocity().scale(p.body.getMassProperties().mass!)),Vector3.Zero())
}
try {
  const p=facing(0,'monolite')
  let refused=false
  try {y.works.hands('push',2,p)}catch {refused=true}
  const before=momentum()
  y.works.hands('push',0,p)
  const queuedImpulse=momentum().subtract(before).length()
  y.works.beforeStep(dt,()=>{})
  const residual=momentum().subtract(before).length(),force=y.works.efforts[0].force
  const reaction=y.crew[0].body.getLinearVelocity().scale(y.crew[0].body.getMassProperties().mass!).length()
  fresh()
  const angled=facing(0,'monolite')
  y.works.hands('push',0,angled,0,0,undefined,Infinity,-35)
  y.works.beforeStep(dt,()=>{})
  const downward=y.works.applied[0].force.y
  fresh()
  y.works.assign('dig',3,0.75,1.75)
  y.works.assign('dig',0,-1,-1.25)
  y.works.hands('hold',1,facing(1,'palo-1'))
  y.works.hands('push',2,facing(2,'palo-9'))
  let concurrent=0,together=0
  run(0.5,()=>{
    const active=y.works.efforts.filter(e=>e.force>0).length
    concurrent=Math.max(concurrent,active)
    if (active===4) together+=dt
  })
  y.works.stop(0);run(0.5)
  const loads=[...y.works.loads]
  y.works.assign('deposit',3,0.75,1.75);run(0.5)
  const reassigned=y.works.loads[3]
  fresh()
  const mono=facing(0,'monolite')
  y.works.hands('haul',0,mono)
  let paid=0,tension=0,takeUp=0,original=0,workAtRest=0,heldWork=0
  run(1.5,()=>{
    const job=y.works.jobs[0]
    if (job?.kind==='haul'&&job.line) {
      paid=Math.max(paid,80-y.connections.stock.free)
      if (!original) original=job.line.rest
      takeUp=Math.max(takeUp,original-job.line.rest)
      tension=Math.max(tension,job.line.tension)
      heldWork=Math.max(heldWork,y.works.efforts[0].work)
    }
  })
  const stoneTravel=y.pieces[0].mesh.position.subtract(new Vector3(-1.3,0.16,-0.5)).length()

  y.works.stop(0);run(dt)
  const returned=y.connections.stock.free
  y.works.hands('hold',0,facing(0,'monolite'));run(3)
  const fatigue=y.works.efforts[0].fatigue
  workAtRest=y.works.efforts[0].work
  y.works.stop(0);run(1)
  const afterRest=y.works.efforts[0].fatigue
  fresh()
  y.works.assign('carry',0,-2.8,-1.35);run(4)
  const p0=facing(0,'palo-1'),p1=facing(1,'palo-1')
  const start=[p0.piece,p1.piece].map(p=>p.mesh.position.clone())
  for(const [i,point] of [p0,p1].entries()) {
    const pos=y.crew[i].mesh.position
    y.works.hands('porter',i,point,pos.x-0.65,pos.z+0.65)
  }
  let lift=0,teamSeconds=0
  run(3,()=>{
    lift=Math.max(lift,(p0.piece.mesh.position.y+p1.piece.mesh.position.y-start[0].y-start[1].y)/2)
    if(y.works.jobs[0]?.kind==='porter' && y.works.jobs[1]?.kind==='porter') teamSeconds+=dt
  })
  const transport=(p0.piece.mesh.position.z+p1.piece.mesh.position.z-start[0].z-start[1].z)/2
  fresh()
  y.works.assign('carry',0,-1.6,0.65)
  let detour=0
  run(13,()=>{detour=Math.max(detour,Math.abs(y.crew[0].mesh.position.x+1.6))})
  const routeError=Math.hypot(y.crew[0].mesh.position.x+1.6,y.crew[0].mesh.position.z-0.65)
  fresh()
  const top=(id:string)=>{
    const piece=y.representative(id),center=piece.mesh.position
    const hit=y.solver.raycast(center.add(new Vector3(0,4,0)),center)
    if (hit.body!==piece.body) throw Error('Superficie superiore coperta.')
    return {piece,local:Vector3.TransformCoordinates(hit.hitPointWorld,Matrix.Invert(piece.mesh.computeWorldMatrix(true)))}
  }
  const ends=[top('palo-2'),top('palo-1')]
  const rope=y.connections.attach('rope',ends,1.3)
  const free=y.connections.stock.free, logEnd=ends[0].piece.mesh.position.clone()
  y.works.hands('haul',1,ends[1],0,0,rope)
  run(dt)
  const held=[...y.connections.links.values()].find(l=>l.grip)
  const transferred=!!held && held.strand===rope.strand && y.connections.stock.free===free
  let existingTension=0
  run(4,()=>{existingTension=Math.max(existingTension,held?.tension??0)})
  const logTravel=Vector3.Distance(ends[0].piece.mesh.position,logEnd)
  y.works.stop(1);run(dt)
  const existingReturned=y.connections.stock.free
  document.querySelector('output')!.textContent=JSON.stringify({downward,transferred,existingTension,existingReturned,logTravel,detour,routeError,dt,refused,queuedImpulse,residual,reaction,force,concurrent,together,loads,reassigned,tension,
    takeUp,paid,returned,stoneTravel,heldWork,workAtRest,fatigue,afterRest,lift,transport,teamSeconds,peakPower,logs})
} catch(e){document.querySelector('output')!.textContent=JSON.stringify({error:String(e),logs})}
finally {y.dispose();runtime.dispose()}
