import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import type { SandboxWorld } from './world'
import type { Triple } from '../science/solids'

export interface Anchor { part?:string; point:Triple }
export function anchorAt(world:SandboxWorld,point:Vector3,id?:string):Anchor {
  const mesh=id && world.parts.get(id)?.mesh
  const p=mesh ? Vector3.TransformCoordinates(point,Matrix.Invert(mesh.computeWorldMatrix(true))) : point
  return {part:id,point:p.asArray() as Triple}
}
export function resolve(world:SandboxWorld,a:Anchor) {
  const p=Vector3.FromArray(a.point)
  if (!a.part) return p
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
      return Vector3.Distance(coordinates[0],coordinates[1]).toFixed(3)+' m'
    })
  }
  remove(i:number) { this.items.splice(i,1)[0]?.line?.dispose() }
}
