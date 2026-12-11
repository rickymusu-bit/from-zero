import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { soil, SoilGrid } from '../science/soil'
import type { Mobile } from './surface'
import { groundPoint } from './surface'

export type EarthAction = 'dig'|'deposit'|'level'|'compact'|'carry'
export interface EarthOrder { action: EarthAction; worker: number; target: number; remaining: number; credit: number }

export class Earthworks {
  readonly loads: number[]
  private readonly tare: number[]
  constructor(private grid: SoilGrid, private crew: Mobile[], private solver: PhysicsEngine) {
    this.loads=crew.map(()=>0)
    this.tare=crew.map(w=>w.body.getMassProperties().mass!)
  }
  reachable(worker: Mobile,i: number) {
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
  advance(order: EarthOrder,ceiling:(i:number)=>number) {
    const dt=order.credit
    order.credit=0
    const {action,target:i,worker:w}=order, worker=this.crew[w], g=this.grid
    if (!this.reachable(worker,i)) return 'Lavoro interrotto. Punto fuori portata, coperto o sotto i piedi.'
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
    if (done<=1e-8) return 'Lavoro terminato. Raggiunto il limite di carico, terreno o spazio disponibile.'
    if (action==='dig' || action==='deposit') worker.body.setMassProperties({mass:this.tare[w]+this.loads[w]})
    order.remaining-=done
    if (order.remaining<=1e-8) return 'Lavoro di terra completato.'
  }
}
