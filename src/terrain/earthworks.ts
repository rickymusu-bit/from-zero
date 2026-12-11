import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { soil, SoilGrid } from '../science/soil'
import type { Mobile } from './surface'
import { groundPoint } from './surface'

export type EarthAction = 'dig'|'deposit'|'level'|'compact'|'carry'
interface Order { action: EarthAction; worker: number; target: number; remaining: number }

export class Earthworks {
  readonly loads: number[]
  private readonly tare: number[]
  private walking?: number
  order?: Order
  constructor(private grid: SoilGrid, private crew: Mobile[], private solver: PhysicsEngine) {
    this.loads=crew.map(()=>0)
    this.tare=crew.map(w=>w.body.getMassProperties().mass!)
  }
  assign(action: EarthAction, worker: number, x: number,z: number) {
    if (!this.crew[worker] || !Number.isFinite(x+z) || Math.max(Math.abs(x),Math.abs(z))>this.grid.size/2)
      throw Error('Scegli un punto nel cantiere.')
    this.order={action,worker,target:this.grid.index(x,z),remaining:action==='compact'?4:soil.carry}
  }
  stop() {
    this.order=undefined
  }
  beforeStep(dt: number,report:(message:string)=>void) {
    const order=this.order
    if (this.walking!==undefined && (order?.action!=='carry' || order.worker!==this.walking)) {
      this.crew[this.walking].body.shape!.material={friction:0.65,restitution:0}
      this.walking=undefined
    }
    if (!order || order.action!=='carry') return
    const worker=this.crew[order.worker], pos=worker.mesh.position
    const offset=new Vector3(this.grid.x(order.target)-pos.x,0,this.grid.z(order.target)-pos.z)
    const feet=this.solver.raycast(pos,pos.add(new Vector3(0,-0.58,0)),{ignoreBody:worker.body})
    const axis=offset.normalizeToNew(), v=worker.body.getLinearVelocity()
    const speed=Math.hypot(v.x,v.z), distance=offset.length()
    const blocked=this.solver.raycast(pos,pos.add(axis.scale(Math.min(distance,0.42))),{ignoreBody:worker.body})
    const stop=(message:string)=>{this.stop();report(message)}
    if (distance<0.10 && speed<0.12) return stop('Trasporto concluso.')
    if (feet.body?.transformNode.name!=='Suolo' || feet.hitNormalWorld.y<0.9 || blocked.hasHit ||
        Vector3.Up().applyRotationQuaternion(worker.mesh.rotationQuaternion!).y<0.8)
      return stop('Trasporto interrotto. Appoggio o passaggio impraticabile.')
    if (this.walking===undefined) {
      this.walking=order.worker
      worker.body.shape!.material={friction:0,restitution:0}
    }
    // The moving feet are unresolved. Apply their finite traction once on the tangent plane.
    const n=feet.hitNormalWorld
    const tangent=axis.subtract(n.scale(Vector3.Dot(axis,n))).normalize()
    const desired=tangent.scale(Math.min(0.55,distance*2))
    const mass=this.tare[order.worker]+this.loads[order.worker]
    const g=new Vector3(0,-9.81,0)
    const accel=desired.subtract(v.subtract(n.scale(Vector3.Dot(v,n)))).scale(4)
      .subtract(g.subtract(n.scale(Vector3.Dot(g,n))))
    const force=accel.scale(mass)
    const limit=Math.min(0.5*mass*9.81*n.y,160,90/Math.max(0.1,speed))
    if (force.length()>limit) force.normalize().scaleInPlace(limit)
    worker.body.applyImpulse(force.scale(dt),pos)
  }
  private reachable(worker: Mobile,i: number) {
    const target=groundPoint(this.grid,this.grid.x(i),this.grid.z(i))
    const center=worker.mesh.position
    if (Vector3.Distance(center,target)>soil.reach || Math.hypot(center.x-target.x,center.z-target.z)<0.32) return false
    const feet=this.solver.raycast(center,center.add(new Vector3(0,-0.58,0)),{ignoreBody:worker.body})
    if (feet.body?.transformNode.name!=='Suolo' || feet.hitNormalWorld.y<0.8) return false
    const overhead=this.solver.raycast(target.add(new Vector3(0,1.4,0)),target.add(new Vector3(0,0.008,0)))
    if (overhead.hasHit && overhead.body?.transformNode.name!=='Suolo') return false
    const tool=target.add(new Vector3(0,0.035,0))
    return !this.solver.raycast(center,tool,{ignoreBody:worker.body}).hasHit
  }
  advance(dt: number,ceiling:(i:number)=>number,report:(message:string)=>void) {
    const order=this.order
    if (!order || order.action==='carry') return
    const {action,target:i,worker:w}=order, worker=this.crew[w], g=this.grid
    const stop=(message:string)=>{ this.order=undefined; report(message) }
    if (!this.reachable(worker,i)) return stop('Lavoro interrotto. Punto fuori portata, coperto o sotto i piedi.')
    let done=0
    if (action==='dig') {
      done=g.dig(i,Math.min(order.remaining,soil.digRate*dt,soil.carry-this.loads[w]))
      this.loads[w]+=done
    } else if (action==='deposit') {
      done=g.deposit(i,Math.min(order.remaining,soil.depositRate*dt,this.loads[w]),ceiling(i))
      this.loads[w]-=done
    } else if (action==='compact') {
      done=g.compact(i,dt)>0?dt:0
    } else {
      const nearby=[i,...g.neighbors(i).filter(j=>this.reachable(worker,j))]
      nearby.sort((a,b)=>g.height(b)-g.height(a))
      const from=nearby[0], to=nearby.at(-1)!
      const equalVolume=(g.height(from)-g.height(to))/(1/g.area[from]+1/g.area[to])
      done=g.transfer(from,to,Math.min(equalVolume,soil.digRate*dt/g.density(from)),ceiling(to))
    }
    if (done<=1e-8) return stop('Lavoro terminato. Raggiunto il limite di carico, terreno o spazio disponibile.')
    if (action==='dig' || action==='deposit') worker.body.setMassProperties({mass:this.tare[w]+this.loads[w]})
    order.remaining-=done
    if (order.remaining<=1e-8) stop('Lavoro di terra completato.')
  }
}
