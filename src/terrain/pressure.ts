import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import type { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody'
import { soil, SoilGrid } from '../science/soil'
import type { Mobile } from './surface'

// Sample the actual underside of the loaded mesh, including tilted and curved pieces.
function contactPatch(grid: SoilGrid, mobile: Mobile, point: Vector3) {
  const mesh=mobile.mesh
  mesh.computeWorldMatrix(true)
  const positions=mesh.getVerticesData(VertexBuffer.PositionKind)!, indices=mesh.getIndices()!
  const vertices: Vector3[]=[]
  for (let k=0;k<positions.length;k+=3)
    vertices.push(Vector3.TransformCoordinates(Vector3.FromArray(positions,k),mesh.getWorldMatrix()))
  const dx=soil.spacing/4, patch=new Map<number,number>()
  const rows=new Map<number,Map<number,number>>()
  for (let k=0;k<indices.length;k+=3) {
    const a=vertices[indices[k]],b=vertices[indices[k+1]],c=vertices[indices[k+2]]
    const det=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)
    if (Math.abs(det)<1e-10) continue
    for (let iz=Math.floor(Math.min(a.z,b.z,c.z)/dx);iz<=Math.floor(Math.max(a.z,b.z,c.z)/dx);iz++) {
      const row=rows.get(iz) ?? new Map<number,number>()
      rows.set(iz,row)
      for (let ix=Math.floor(Math.min(a.x,b.x,c.x)/dx);ix<=Math.floor(Math.max(a.x,b.x,c.x)/dx);ix++) {
        const x=(ix+0.5)*dx-a.x,z=(iz+0.5)*dx-a.z
        const u=(x*(c.z-a.z)-z*(c.x-a.x))/det,v=((b.x-a.x)*z-(b.z-a.z)*x)/det
        if (u<0 || v<0 || u+v>1) continue
        row.set(ix,Math.min(row.get(ix)??Infinity,a.y+u*(b.y-a.y)+v*(c.y-a.y)))
      }
    }
  }
  let area=0
  for (const [iz,row] of rows) for (const [ix,bottom] of row) {
    const x=(ix+0.5)*dx,z=(iz+0.5)*dx
    if (Math.abs(grid.surface(x,z)-bottom)>0.025) continue
    const u=(x+grid.size/2)/soil.spacing,v=(z+grid.size/2)/soil.spacing
    const col=Math.floor(u),row=Math.floor(v)
    if (col<0 || row<0 || col>=grid.count-1 || row>=grid.count-1) continue
    const i=col+row*grid.count,fx=u-col,fz=v-row
    const weights=fx+fz<=1 ? [[i,1-fx-fz],[i+1,fx],[i+grid.count,fz]] :
      [[i+grid.count+1,fx+fz-1],[i+1,1-fz],[i+grid.count,1-fx]]
    for (const [node,weight] of weights) if(weight>0)
      patch.set(node,(patch.get(node)??0)+weight*dx*dx)
    area+=dx*dx
  }
  if (!area) { area=dx*dx; patch.set(grid.index(point.x,point.z),area) }
  return {patch,area}
}

interface Contact {
  mobile: Mobile
  impulse: number
  steps: number
  currentImpulse: number
  previous: boolean
  seen: boolean
  point: Vector3
  last?: { force: number; patch: Map<number,number>; area: number }
}
export class GroundPressure {
  private contacts: Contact[]=[]
  readonly readings = new Map<number,number>()
  constructor(private grid: SoilGrid, ground: Set<PhysicsBody>, mobiles: readonly Mobile[]) {
    for (const mobile of mobiles) {
      const contact={mobile,impulse:0,steps:0,currentImpulse:0,previous:false,seen:false,point:Vector3.Zero()}
      this.contacts.push(contact)
      mobile.body.setCollisionCallbackEnabled(true)
      mobile.body.getCollisionObservable().add(e=>{
        if (!ground.has(e.collidedAgainst) || !e.point || !e.normal) return
        contact.seen=true
        contact.point.copyFrom(e.point)
        contact.currentImpulse+=Math.abs(e.impulse*e.normal.y)
      })
    }
  }
  sample() {
    for (const c of this.contacts) {
      if (c.seen && c.previous) {
        c.steps++
        c.impulse+=c.currentImpulse
      }
      c.previous=c.seen
      c.currentImpulse=0
      c.seen=false
    }
  }
  settle(dt: number, steps: number) {
    this.readings.clear()
    const forces=new Map<number,number>()
    for (const c of this.contacts) {
      if (c.steps>=steps*0.7 && c.impulse>0) {
        c.last={...contactPatch(this.grid,c.mobile,c.point),force:c.impulse/(dt*c.steps/steps)}
      } else {
        const native=(c.mobile.mesh.getScene().getPhysicsEngine()!.getPhysicsPlugin() as HavokPlugin)._hknp
        const asleep=native.HP_Body_GetActivationState(c.mobile.body._pluginData.hpBodyId)[1]===native.ActivationState.INACTIVE
        if (!asleep) c.last=undefined
      }
      if (c.last) {
        const {patch,area,force}=c.last
        for (const [i,a] of patch) {
          // Spread a broad footing over its actual area. Resolve a narrow foot
          // within the column using its local contact stress (bounded to one cell).
          const q=force/area
          const share=q*a
          forces.set(i,(forces.get(i)??0)+share)
          this.readings.set(i,Math.max(this.readings.get(i)??0,q))
        }
      }
      c.impulse=0
      c.steps=0
    }
    for (const [i,f] of forces) {
      const q=Math.max(this.readings.get(i)!,f/this.grid.area[i])
      this.readings.set(i,q)
      this.grid.settle(i,q,dt*Math.min(1,f/(q*this.grid.area[i])))
    }
  }
}
