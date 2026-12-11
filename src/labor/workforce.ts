import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { Effort } from '../science/labor'
import { soil, SoilGrid } from '../science/soil'
import type { Mobile } from '../terrain/surface'
import { Earthworks, type EarthAction, type EarthOrder } from '../terrain/earthworks'
import { applicationPoint, canReach, footing, handForce, pointResponse, type ContactSelection } from '../physics/push'
import { normalAt,onSurface } from '../physics/rope-path'
import type { Connections, Link } from '../physics/connections'
import type { RigidPiece } from '../world/rigid-piece'
import { site } from '../world/scenario'
import { walk, type Walk } from './travel'

export type HandTask='push'|'hold'|'porter'|'haul'
interface Hands {
  kind:HandTask; point:ContactSelection; offset:Vector3; goal:Walk; remaining:number
  pitch:number; source?:Link; line?:Link
}
interface Rig { kind:'rig'; points:ContactSelection[]; stage:number; seconds:number; complete:()=>void; goal?:Walk }
type Job=Hands|Rig|{kind:'earth'; order:EarthOrder; goal:Walk}
export const actions={push:'Spinta',hold:'Sostegno',porter:'Trasporto palo',haul:'Trazione',
  rig:'Cordame',dig:'Scavo',deposit:'Deposito',level:'Livellamento',compact:'Compattazione',carry:'Cammino'}

export class Workforce {
  readonly soilWork:Earthworks
  readonly efforts:Effort[]
  readonly jobs:(Job|undefined)[]
  readonly messages:string[]
  readonly forces=new Map<RigidPiece,number>()
  readonly applied:{selection:ContactSelection;force:Vector3}[]=[]
  private pending=new Map<number,Job|undefined>()
  private walking=new Set<number>()
  private worked:boolean[]
  constructor(private grid:SoilGrid,readonly crew:Mobile[],private solver:PhysicsEngine,
    private pieces:RigidPiece[],private network:Connections) {
    this.soilWork=new Earthworks(grid,crew,solver)
    this.efforts=crew.map(()=>new Effort())
    this.jobs=crew.map(()=>undefined)
    this.worked=crew.map(()=>false)
    this.messages=crew.map(()=>'Disponibile')
  }
  get loads() { return this.soilWork.loads }
  planned(i:number) { return this.pending.has(i)?this.pending.get(i):this.jobs[i] }
  label(i:number) {
    const job=this.planned(i)
    return job ? actions[job.kind==='earth'?job.order.action:job.kind] : this.messages[i]
  }
  private queue(i:number,job?:Job) {
    if (!this.crew[i]) throw Error('Scegli un lavoratore del cantiere.')
    this.pending.set(i,job)
    this.messages[i]=job?'Ordine assegnato':'A riposo'
  }
  private goal(x:number,z:number) {
    if (!Number.isFinite(x+z) || Math.max(Math.abs(x),Math.abs(z))>this.grid.size/2)
      throw Error('Scegli un punto nel cantiere.')
    return {x,z}
  }
  assign(action:EarthAction,i:number,x:number,z:number) {
    const goal=this.goal(x,z)
    this.queue(i,{kind:'earth',goal,order:{action,worker:i,target:this.grid.index(x,z),remaining:action==='compact'?4:soil.carry,credit:0}})
  }
  hands(kind:HandTask,i:number,selected:ContactSelection,x=0,z=0,source?:Link,remaining=Infinity,pitch=0) {
    const w=this.crew[i], point=source?.nodes.at(-1)??selected
    if (!w || !onSurface(point) || !canReach(w,point,this.solver)) throw Error('Punto fuori portata o coperto.')
    if (kind==='porter' && point.piece.spec.geometry.kind!=='wood') throw Error('Seleziona un palo da trasportare.')
    if (!Number.isFinite(pitch) || Math.abs(pitch)>90) throw Error('Inclinazione fuori intervallo.')
    const offset=applicationPoint(point).subtract(w.mesh.position)
    this.queue(i,{kind,point:{piece:point.piece,local:point.local.clone()},goal:this.goal(x,z),offset,source,remaining,pitch})
  }
  quickPush(point:ContactSelection) {
    const i=this.crew.findIndex((w,k)=>!this.planned(k) && canReach(w,point,this.solver))
    if (i<0) throw Error('Punto fuori portata o lavoratori occupati.')
    this.hands('push',i,point,0,0,undefined,site.push.seconds)
    return i
  }
  rig(i:number,points:ContactSelection[],complete:()=>void) {
    this.queue(i,{kind:'rig',points:[...points],stage:0,seconds:0,complete})
  }
  stop(i:number) { this.queue(i) }
  private end(i:number,message:string) {
    const old=this.jobs[i]
    if (old?.kind==='haul' && old.line) this.network.release(old.line.id)
    if (this.walking.delete(i)) this.crew[i].body.shape!.material={friction:0.65,restitution:0}
    this.jobs[i]=undefined
    this.messages[i]=message
  }
  private move(i:number,goal:Walk,dt:number,held?:RigidPiece) {
    const worker=this.crew[i]
    if (!this.walking.has(i)) {
      worker.body.shape!.material={friction:0,restitution:0}
      this.walking.add(i)
    }
    const obstacles=[...this.pieces,...this.crew].filter(m=>m!==worker && m!==held &&
      !(held?.assembly && 'assembly' in m && m.assembly===held.assembly))
    return walk(worker,goal,this.efforts[i],dt,this.grid,this.solver,obstacles)
  }
  private rigStep(job:Rig,i:number,dt:number) {
    const target=job.points[job.stage], worker=this.crew[i], effort=this.efforts[i]
    if (target && !canReach(worker,target,this.solver)) {
      if (!job.goal) {
        const p=applicationPoint(target), approach=worker.mesh.position.subtract(p)
        approach.y=0; approach.normalize()
        job.goal=this.goal(p.x+0.65*approach.x,p.z+0.65*approach.z)
      }
      if (this.move(i,job.goal,dt)) throw Error('Nodo coperto. Cambia posizione o punto di legatura.')
      return
    }
    if (this.walking.delete(i)) worker.body.shape!.material={friction:0.65,restitution:0}
    job.goal=undefined
    job.seconds+=dt*effort.factor
    effort.charge(45,28*dt*effort.factor)
    if (job.seconds<0.7) return
    job.stage++; job.seconds=0
    if (job.stage<job.points.length) return
    job.complete()
    return 'Lavoro di cordame concluso.'
  }
  private tickJob(job:Job,i:number,dt:number) {
    const worker=this.crew[i],effort=this.efforts[i],normal=footing(worker,this.solver)
    if (!normal) throw Error('Appoggio perso. Lavoro interrotto.')
    if (effort.factor<0.08) throw Error('Lavoratore affaticato. Occorre riposo.')
    if (job.kind==='rig') return this.rigStep(job,i,dt)
    if (job.kind==='earth') {
      const o=job.order
      if (o.action==='carry') return this.move(i,job.goal,dt)?'Trasporto concluso.':undefined
      if (!this.soilWork.reachable(worker,o.target)) throw Error('Lavoro interrotto. Punto fuori portata o coperto.')
      const watts={dig:96,deposit:72,compact:75,level:60}[o.action]
      const time=Math.min(dt*effort.factor,effort.availableWork/watts)
      o.credit+=time
      effort.charge(100*effort.factor,watts*time)
      return
    }
    if (job.kind==='haul') {
      if (!job.line) job.line=this.network.grasp(worker,effort,job.point,job.source)
      if (!this.network.links.has(job.line.id)) return 'Presa della corda terminata.'
      return
    }
    if (!canReach(worker,job.point,this.solver,job.kind!=='push')) throw Error('Contatto perso. Presa interrotta.')
    const p=applicationPoint(job.point), arm=p.subtract(worker.mesh.position)
    let demand:Vector3
    if (job.kind==='push') {
      arm.y=0
      const pitch=job.pitch*Math.PI/180
      const axis=arm.normalize().scale(Math.cos(pitch))
      axis.y=Math.sin(pitch)
      const outward=normalAt(job.point).applyRotationQuaternion(job.point.piece.mesh.rotationQuaternion!)
      if (Vector3.Dot(axis,outward)>0.02) throw Error('La spinta punta fuori dalla superficie. Cambia presa o inclinazione.')
      demand=axis.scale(Number.isFinite(job.remaining)?site.push.newtons:effort.capacity)
    } else {
      const goal=worker.mesh.position.add(job.offset)
      goal.y+=job.kind==='porter'?0.20:0
      const rel=pointResponse(job.point.piece,p,Vector3.Up()).velocity.subtract(worker.body.getLinearVelocity())
      demand=goal.subtract(p).scale(1400).subtract(rel.scale(55))
      // Feed-forward weight is shared only by hands actually holding the same member.
      const piece=job.point.piece
      const holders=this.jobs.filter(other=>other && (other.kind==='porter' || other.kind==='hold') &&
        (other.point.piece===piece || (piece.assembly && other.point.piece.assembly===piece.assembly))).length
      demand.y+=(piece.assembly?.mass??piece.mass)*9.81/Math.max(1,holders)
    }
    const duration=Math.min(dt,job.remaining)
    const f=handForce(worker,job.point,demand,normal,effort,duration)
    this.applied.push({selection:job.point,force:f})
    this.forces.set(job.point.piece,(this.forces.get(job.point.piece)??0)+f.length())
    job.remaining-=duration
    if (job.remaining<=1e-8) return 'Spinta conclusa.'
    if (job.kind==='porter' && this.move(i,job.goal,dt,job.point.piece)) return 'Palo arrivato. Presa rilasciata.'
  }
  beforeStep(dt:number,report:(s:string)=>void) {
    for (const [i,job] of this.pending) {
      this.end(i,job?'Ordine assegnato':'A riposo')
      this.jobs[i]=job
    }
    this.pending.clear()
    this.applied.length=0; this.forces.clear()
    this.jobs.forEach((job,i)=>{
      this.efforts[i].begin(dt)
      this.worked[i]=!!job
      if (!job) return
      try {
        const message=this.tickJob(job,i,dt)
        if (message) { this.end(i,message); report(message) }
      } catch (e) {
        const message=e instanceof Error?e.message:'Ordine interrotto.'
        this.end(i,message);report(message)
      }
    })
  }
  afterStep() { this.efforts.forEach((effort,i)=>effort.finish(this.worked[i])) }
  advance(ceiling:(i:number)=>number,report:(s:string)=>void) {
    this.jobs.forEach((job,i)=>{
      if (job?.kind!=='earth' || job.order.action==='carry') return
      const message=this.soilWork.advance(job.order,ceiling)
      if (message) {this.end(i,message);report(message)}
    })
  }
  dispose() { this.jobs.forEach((_,i)=>this.end(i,'A riposo')) }
}
