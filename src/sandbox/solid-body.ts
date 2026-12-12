import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { ProximityCastResult } from '@babylonjs/core/Physics/proximityCastResult'
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import type { Scene } from '@babylonjs/core/scene'
import { RigidBodies } from '../physics/objects'
import { solids, projectedArea } from '../science/solids'
import { properties } from './project'
import type { Part } from './project'

export function meshFor(scene:Scene,p:Part) {
  const [x,y,z] = p.size
  const mesh = p.shape==='box' ? MeshBuilder.CreateBox(p.id,{width:x,height:y,depth:z},scene)
    : p.shape==='sphere' ? MeshBuilder.CreateSphere(p.id,{diameter:x,segments:16},scene)
    : MeshBuilder.CreateCylinder(p.id,{diameter:x,height:y,tessellation:40},scene)
  mesh.position.copyFromFloats(...p.position)
  mesh.rotationQuaternion = Quaternion.FromEulerVector(Vector3.FromArray(p.angles).scale(Math.PI/180))
  mesh.receiveShadows = true
  mesh.computeWorldMatrix(true)
  return mesh
}
export function solidBody(scene:Scene,p:Part) {
  const mesh = meshFor(scene,p)
  const owner = new RigidBodies(scene)
  const props = properties(p)
  const shape = p.shape==='box' ? PhysicsShapeType.BOX : p.shape==='sphere' ? PhysicsShapeType.SPHERE : PhysicsShapeType.CYLINDER
  const {body} = owner.add(mesh,props.mass,solids[p.material].friction,shape)
  body.setLinearDamping(0)
  body.setAngularDamping(0)
  body.setMassProperties({mass:props.mass,centerOfMass:Vector3.Zero(),inertiaOrientation:Quaternion.Identity(),
    inertia:Vector3.FromArray(props.inertia).scale(1/props.mass)})
  return {mesh,body,owner,p,...props}
}
export type SolidBody = ReturnType<typeof solidBody>
export function overlaps(scene:Scene,solid:SolidBody) {
  const result = new ProximityCastResult()
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as HavokPlugin
  plugin.shapeProximity({shape:solid.body.shape!,position:solid.mesh.position,rotation:solid.mesh.rotationQuaternion!,
    ignoreBody:solid.body,maxDistance:0,shouldHitTriggers:false},new ProximityCastResult(),result)
  return result.hasHit && result.hitDistance < -.002
}
export function airImpulse(p:Part,mass:number,volume:number,v:Vector3,rotation:Quaternion,dt:number,buoyancyInSolver=false) {
  const speed=v.length()
  const impulse = new Vector3(0,buoyancyInSolver?0:1.225*volume*9.81*dt,0)
  if(buoyancyInSolver&&speed<.02)return impulse
  if (speed>0) {
    const n = v.scale(1/speed).applyRotationQuaternion(rotation.conjugate())
    const area = projectedArea(p.shape,p.size,n)
    const cd = p.shape==='sphere' ? .47 : p.shape==='box' ? 1.05 : 1.1
    const k = .5*1.225*cd*area*speed*dt/mass
    impulse.subtractInPlace(v.scale(mass*k/(1+k)))
  }
  return impulse
}
export function atmosphere(s:SolidBody,dt:number,buoyancyInSolver=false) {
  const impulse=airImpulse(s.p,s.mass,s.volume,s.body.getLinearVelocity(),s.mesh.rotationQuaternion!,dt,buoyancyInSolver)
  if(impulse.lengthSquared()>0)s.body.applyImpulse(impulse,s.mesh.position)
}
