import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mobile } from '../terrain/surface'
import type { SoilGrid } from '../science/soil'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import { affordableImpulse, Effort, labor } from '../science/labor'
import { footing } from '../physics/push'

export interface Walk { x: number; z: number; path?: Vector3[]; stalled?: number; waiting?: number; retry?: number }
const stride=0.5, radius=0.24

function segmentClear(a:Vector3,b:Vector3,grid:SoilGrid, obstacles:readonly Mobile[],margin=radius) {
  const distance=Math.hypot(b.x-a.x,b.z-a.z), steps=Math.max(1,Math.ceil(distance/0.125))
  let last=grid.surface(a.x,a.z)
  const boxes=obstacles.map(m=>m.mesh.getBoundingInfo().boundingBox)
  for (let j=1;j<=steps;j++) {
    const t=j/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=grid.surface(x,z)
    if (Math.max(Math.abs(x),Math.abs(z))>grid.size/2-radius || Math.abs(h-last)>0.48*distance/steps+0.001) return false
    for (const box of boxes) {
      const lo=box.minimumWorld,hi=box.maximumWorld
      if (x>lo.x-margin && x<hi.x+margin && z>lo.z-margin && z<hi.z+margin && lo.y<h+0.9 && hi.y>h+0.025) return false
    }
    last=h
  }
  return true
}

// Shortest grid path with a straight-line heuristic, then follow visible waypoints.
function route(start:Vector3,end:Vector3,clear:(a:Vector3,b:Vector3)=>boolean) {
  interface Node { point:Vector3; cost:number; score:number; parent?:Node }
  const open:Node[]=[{point:start,cost:0,score:0}], visited=new Map<string,number>()
  while (open.length && visited.size<2500) {
    let best=0
    for (let i=1;i<open.length;i++) if (open[i].score<open[best].score) best=i
    const node=open.splice(best,1)[0]
    if (clear(node.point,end)) {
      const path=[end]
      for (let n:Node|undefined=node;n?.parent;n=n.parent) path.unshift(n.point)
      return path
    }
    for (let dx=-1;dx<=1;dx++) for (let dz=-1;dz<=1;dz++) {
      if (!dx && !dz) continue
      const x=Math.round(node.point.x/stride)+dx,z=Math.round(node.point.z/stride)+dz,key=x+','+z
      const p=new Vector3(x*stride,0,z*stride), cost=node.cost+Math.hypot(p.x-node.point.x,p.z-node.point.z)
      if (cost>=(visited.get(key)??Infinity) || !clear(node.point,p)) continue
      visited.set(key,cost)
      open.push({point:p,cost,score:cost+Math.hypot(p.x-end.x,p.z-end.z),parent:node})
    }
  }
}

export function walk(worker:Mobile,goal:Walk,effort:Effort,dt:number,grid:SoilGrid,solver:PhysicsEngine,obstacles:Mobile[]) {
  const pos=worker.mesh.position, n=footing(worker,solver), velocity=worker.body.getLinearVelocity()
  if (!n) throw Error('Appoggio perso durante il cammino.')
  const end=new Vector3(goal.x,0,goal.z),distance=Math.hypot(end.x-pos.x,end.z-pos.z)
  const speed=Math.hypot(velocity.x,velocity.z)
  if (distance<0.10 && speed<0.12) return true
  const clear=(a:Vector3,b:Vector3)=>segmentClear(a,b,grid,obstacles)
  if (goal.retry && goal.retry>0) { goal.retry-=dt; return false }
  if (!goal.path?.length || !clear(pos,goal.path[0])) {
    const clearance=(a:Vector3,b:Vector3)=>segmentClear(a,b,grid,obstacles,radius+0.035)
    goal.path=clear(pos,end)?[end]:clearance(end,end)?route(pos,end,clearance):undefined
    if (!goal.path) {
      goal.waiting=(goal.waiting??0)+0.25
      if (goal.waiting>=1.5) throw Error('Percorso impraticabile o destinazione occupata.')
      goal.retry=0.25
      return false
    }
    goal.waiting=0
  }
  while (goal.path.length>1 && clear(pos,goal.path[1])) goal.path.shift()
  const next=goal.path[0], axis=new Vector3(next.x-pos.x,0,next.z-pos.z).normalize()
  const tangent=axis.subtract(n.scale(Vector3.Dot(axis,n))).normalize()
  const desired=tangent.scale(Math.min(0.55*effort.factor,Math.hypot(next.x-pos.x,next.z-pos.z)*2))
  const props=worker.body.getMassProperties(), mass=props.mass!, g=new Vector3(0,-9.81,0)
  const acceleration=desired.subtract(velocity.subtract(n.scale(Vector3.Dot(velocity,n)))).scale(4)
    .subtract(g.subtract(n.scale(Vector3.Dot(g,n))))
  const direction=acceleration.normalizeToNew()
  const demand=Math.max(0,Math.min(mass*acceleration.length(),labor.friction*mass*9.81*n.y,160,effort.capacity-effort.force))
  const v=Vector3.Dot(velocity,direction)
  const j=affordableImpulse(demand*dt,v,1/mass,Math.min(effort.availableWork,90*dt))
  worker.body.applyImpulse(direction.scale(j),Vector3.TransformCoordinates(props.centerOfMass!,worker.mesh.computeWorldMatrix(true)))
  effort.charge(j/dt,j*v+j*j/(2*mass))
  goal.stalled=(distance>0.15 && speed<0.035) ? (goal.stalled??0)+dt : 0
  if (goal.stalled>1.5) throw Error('Passaggio bloccato o carico eccessivo.')
  return false
}
