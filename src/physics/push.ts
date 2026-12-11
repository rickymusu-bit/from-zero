import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { PhysicsEngine } from '@babylonjs/core/Physics/v2/physicsEngine'
import type { RigidPiece } from '../world/rigid-piece'
import type { Mobile } from '../terrain/surface'
import { affordableImpulse, Effort, labor } from '../science/labor'

export interface ContactSelection { piece: RigidPiece; local: Vector3 }
export function applicationPoint({ piece, local }: ContactSelection) {
  return Vector3.TransformCoordinates(local, piece.mesh.computeWorldMatrix(true))
}

export function footing(worker: Mobile, solver: PhysicsEngine) {
  const pos=worker.mesh.position
  const feet=solver.raycast(pos,pos.add(new Vector3(0,-0.51,0)),{ignoreBody:worker.body})
  if (feet.body?.transformNode.name!=='Suolo' || feet.hitNormalWorld.y<0.88 ||
      Vector3.Up().applyRotationQuaternion(worker.mesh.rotationQuaternion!).y<0.8 ||
      Math.abs(worker.body.getLinearVelocity().y)>0.7) return
  return feet.hitNormalWorld.clone()
}

// Pick the surface facing this worker, including the near end of a long member.
export function nearFace(worker: Mobile, piece: RigidPiece, solver: PhysicsEngine) {
  const matrix=piece.mesh.computeWorldMatrix(true)
  const pos=Vector3.TransformCoordinates(worker.mesh.position,Matrix.Invert(matrix)),g=piece.spec.geometry
  const clamp=(n:number,extent:number)=>Math.max(-extent,Math.min(extent,n))
  const aim=g.kind==='wood' ? new Vector3(0,clamp(pos.y,g.length*0.49),0) :
    new Vector3(clamp(pos.x,g.length*0.49),clamp(pos.y,g.height*0.49),clamp(pos.z,g.width*0.49))
  const hit=solver.raycast(worker.mesh.position,Vector3.TransformCoordinates(aim,matrix),{ignoreBody:worker.body})
  if (hit.body===piece.body) return hit.hitPointWorld.clone()
}

export function canReach(worker: Mobile, target: ContactSelection, solver: PhysicsEngine, gripping=false) {
  const point=applicationPoint(target), delta=point.subtract(worker.mesh.position)
  if (delta.length()>labor.reach || !footing(worker,solver)) return false
  const hit=solver.raycast(worker.mesh.position, point.add(delta.normalize().scale(0.06)),{ignoreBody:worker.body})
  const g=target.piece.spec.geometry
  const clearance=gripping && g.kind==='wood' ? g.diameter+0.045 : 0.045
  return hit.body===target.piece.body && Vector3.Distance(hit.hitPointWorld,point)<clearance
}

export function pointResponse(mobile: Mobile, point: Vector3, axis: Vector3) {
  const props=mobile.body.getMassProperties()
  const center=Vector3.TransformCoordinates(props.centerOfMass!,mobile.mesh.computeWorldMatrix(true))
  const arm=point.subtract(center)
  const velocity=mobile.body.getLinearVelocity().add(Vector3.Cross(mobile.body.getAngularVelocity(),arm))
  const orientation=mobile.mesh.rotationQuaternion!.multiply(props.inertiaOrientation!)
  const torque=Vector3.Cross(arm,axis).applyRotationQuaternion(orientation.conjugate())
  const i=props.inertia!, mass=props.mass!
  const inverseMass=(1+torque.x**2/i.x+torque.y**2/i.y+torque.z**2/i.z)/mass
  return {velocity,inverseMass}
}

export function handForce(worker: Mobile, selection: ContactSelection, desired: Vector3, normal: Vector3, effort: Effort, dt: number) {
  const point=applicationPoint(selection), axis=desired.normalizeToNew()
  const a=pointResponse(selection.piece,point,axis), b=pointResponse(worker,point,axis)
  const speed=Vector3.Dot(a.velocity.subtract(b.velocity),axis), w=a.inverseMass+b.inverseMass
  // Tangential reaction must fit the foot friction cone after the hand's normal reaction.
  const axial=Vector3.Dot(axis,normal)
  const demand=Math.sqrt(Math.max(0,1-axial*axial))-labor.friction*axial
  const normalWeight=worker.body.getMassProperties().mass!*9.81*normal.y
  const grip=labor.friction*normalWeight/Math.max(0.001,demand)
  const request=Math.max(0,Math.min(desired.length(),effort.capacity-effort.force,grip))
  const j=affordableImpulse(request*dt,speed,w,effort.availableWork)
  const impulse=axis.scale(j)
  selection.piece.body.applyImpulse(impulse,point)
  worker.body.applyImpulse(impulse.negate(),point)
  effort.charge(j/dt,j*speed+0.5*w*j*j)
  return axis.scale(j/dt)
}
