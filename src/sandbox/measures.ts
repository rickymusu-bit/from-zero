import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import { surfaceError } from './structure'
import type { SandboxWorld } from './world'
import type { Triple } from '../science/solids'

export interface Anchor { part?:string; point:Triple; surface?:boolean }
export function anchorAt(world:SandboxWorld,point:Vector3,id?:string):Anchor {
  const solid=id ? world.parts.get(id) : undefined
  const mesh=solid?.mesh
  const p=mesh ? Vector3.TransformCoordinates(point,Matrix.Invert(mesh.computeWorldMatrix(true))) : point
  if(solid?.p.shape==='sphere')p.normalize().scaleInPlace(solid.p.size[0]/2)
  else if(solid && solid.p.shape!=='box' && Math.abs(Math.abs(p.y)-solid.p.size[1]/2)>.0001){
    const radial=Math.hypot(p.x,p.z)
    if(radial>0){const factor=solid.p.size[0]/(2*radial);p.x*=factor;p.z*=factor}
  }
  return {part:id,point:p.asArray() as Triple,surface:!!id}
}
export function resolve(world:SandboxWorld,a:Anchor) {
  const p=Vector3.FromArray(a.point)
  if (!a.part) return p
  const spec=world.parts.get(a.part)?.p??world.beams.get(a.part)?.p
  if(a.surface&&spec&&surfaceError(spec,a.point)>.0041)return
  const end=world.bind({part:a.part,point:a.point})
  return end && Vector3.TransformCoordinates(end.local,end.solid.mesh.computeWorldMatrix(true))
}
export class Stopwatch {
  time=0
  running=false
  tick(dt:number) { if (this.running) this.time+=dt }
  reset() { this.time=0; this.running=false }
}
export class Measurements {
  readonly items:{anchors:Anchor[];line?:LinesMesh}[]=[]
  readings:string[]=[]
  update(world:SandboxWorld) {
    this.readings=this.items.map(item=>{
      const points=item.anchors.map(a=>resolve(world,a))
      if (points.some(p=>!p)) {
        item.line?.setEnabled(false)
        return 'Ancoraggio rimosso'
      }
      const coordinates=points as Vector3[]
      item.line=MeshBuilder.CreateLines('Metro',{points:coordinates,instance:item.line},world.scene)
      item.line.isPickable=false
      item.line.setEnabled(true)
      item.line.color=Color3.FromHexString('#f2b352')
      if(coordinates.length===3) {
        const [a,b,c]=coordinates, u=a.subtract(b),v=c.subtract(b)
        if(u.length()*v.length()<1e-10)return 'Direzione nulla'
        const angle=Math.atan2(Vector3.Cross(u,v).length(),Vector3.Dot(u,v))
        return (angle*180/Math.PI).toFixed(1)+'°'
      }
      return Vector3.Distance(coordinates[0],coordinates[1]).toFixed(3)+' m'
    })
  }
  remove(i:number) { this.items.splice(i,1)[0]?.line?.dispose() }
}
