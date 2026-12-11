import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Physics6DoFConstraint } from '@babylonjs/core/Physics/v2/physicsConstraint'
import { PhysicsConstraintAxis as Axis } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { PhysicsEventType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { readReaction } from '../physics/reaction'
import { pointResponse } from '../physics/push'
import { tension } from '../science/cordage'
import { materials, section, poleDemand } from '../science/materials'
import { solids } from '../science/solids'
import type { Triple } from '../science/solids'
import type { Attachment, Part, Link } from './project'
import type { SolidBody } from './solid-body'

export const tuple=(v:Vector3)=>v.asArray() as Triple
export const toLocal=(s:SolidBody,p:Vector3)=>Vector3.TransformCoordinates(p,Matrix.Invert(s.mesh.computeWorldMatrix(true)))
export const toWorld=(s:SolidBody,p:Vector3)=>Vector3.TransformCoordinates(p,s.mesh.computeWorldMatrix(true))
const localAxis=(s:SolidBody,axis:Vector3)=>axis.applyRotationQuaternion(s.mesh.rotationQuaternion!.conjugate())
export interface Endpoint {solid:SolidBody;local:Vector3}

function joint(a:SolidBody,b:SolidBody,pivot:Vector3,axis:Vector3,hinge:boolean) {
  const perp=Vector3.Cross(axis,Math.abs(axis.y)<.8?Vector3.Up():Vector3.Right()).normalize()
  const locked=[Axis.LINEAR_X,Axis.LINEAR_Y,Axis.LINEAR_Z,Axis.ANGULAR_Y,Axis.ANGULAR_Z]
  if(!hinge) locked.push(Axis.ANGULAR_X)
  const c=new Physics6DoFConstraint({pivotA:toLocal(a,pivot),pivotB:toLocal(b,pivot),
    axisA:localAxis(a,axis),axisB:localAxis(b,axis),perpAxisA:localAxis(a,perp),perpAxisB:localAxis(b,perp),collision:false},
    locked.map(axis=>({axis,minLimit:0,maxLimit:0})),a.mesh.getScene())
  a.body.addConstraint(b.body,c)
  return c
}

export function beamAxis(p:Part) {
  if(p.fragment||p.material==='stone'||p.shape==='disc'||p.shape==='sphere') return -1
  const i=p.shape==='box'?p.size.indexOf(Math.max(...p.size)):1
  const transverse=Math.max(p.size[(i+1)%3],p.size[(i+2)%3])
  return p.size[i]>=6*transverse ? i : -1
}
export function splitBeam(s:SolidBody,axis:number,create:(p:Part)=>SolidBody) {
  const p=s.p, length=p.size[axis]
  const along=[0,0,0] as Triple
  along[axis]=1
  const unit=Vector3.FromArray(along)
  const halfSize=[...p.size] as Triple
  halfSize[axis]/=2
  const parts=[-1,1].map((sign,i)=>create({...p,id:p.id+'~'+i,size:halfSize,
    position:tuple(toWorld(s,unit.scale(sign*length/4)))}))
  const c=joint(parts[0],parts[1],s.mesh.position,unit.applyRotationQuaternion(s.mesh.rotationQuaternion!),false)
  let utilization=0,broken=false, peakMoment=0
  const mat=p.material==='wood'?solids.wood:solids.iron
  function sample(dt:number) {
    if(broken) return
    const reaction=readReaction(s.mesh.getScene(),c,dt)
    const f=tuple(localAxis(parts[0],reaction.force)),m=tuple(localAxis(parts[0],reaction.moment))
    const j=(axis+1)%3,k=(axis+2)%3,n=-f[axis],v=Math.hypot(f[j],f[k]),moment=Math.hypot(m[j],m[k])
    peakMoment=Math.max(peakMoment,moment)
    let ratio:number
    if(p.shape==='cylinder'&&p.material==='wood') ratio=poleDemand(p.size[0],length,n,v,moment,m[axis]).utilization
    else {
      const w=p.size[j],h=p.size[k],round=p.shape==='cylinder'
      const a=round?section(w).area:w*h
      const ij=round?section(w).inertia:w*h**3/12,ik=round?ij:h*w**3/12
      const bend=round?moment*w/(2*ij):Math.abs(m[j])*h/(2*ij)+Math.abs(m[k])*w/(2*ik)
      // Conservative rectangular torsion modulus for a solid rectangle (short side squared).
      const torsionMod=round?4*ij/w:.208*Math.max(w,h)*Math.min(w,h)**2
      const shear=(round?4/3:1.5)*v/a+Math.abs(m[axis])/torsionMod
      const normal=Math.abs(n)/(a*(n>=0?mat.tension:mat.compression))
      const euler=Math.PI**2*mat.modulus*Math.min(ij,ik)/(2*length)**2
      ratio=Math.max(normal+bend/mat.bending+shear/mat.shear,-n/euler)
    }
    utilization+=(ratio-utilization)*-Math.expm1(-dt/.04)
    if(utilization>=1) {c.dispose();broken=true}
  }
  return {p,parts,axis,sample,get broken(){return broken},get utilization(){return utilization},get peakMoment(){return peakMoment},
    bind(anchor:Attachment):Endpoint {
      const i=anchor.point[axis]<0?0:1,local=Vector3.FromArray(anchor.point).subtract(unit.scale((i?1:-1)*length/4))
      return {solid:parts[i],local}
    },
    dispose(){if(!broken)c.dispose()},
  }
}
export type Beam = ReturnType<typeof splitBeam>

export function contactDamage(s:SolidBody) {
  let peak=0
  const area=.0025, mat=solids[s.p.material]
  s.body.setCollisionCallbackEnabled(true)
  s.body.getCollisionObservable().add(e=>{
    if(e.type!==PhysicsEventType.COLLISION_STARTED) return
    const energy=e.impulse**2/(2*s.mass)
    peak=Math.max(peak,energy/(.5*mat.tension*area*.02))
  })
  return ()=>peak
}

export function surfaceError(p:Part,v:Triple) {
  if(p.shape==='sphere') return Math.abs(Math.hypot(...v)-p.size[0]/2)
  if(p.shape==='box') return Math.abs(Math.max(...v.map((x,i)=>Math.abs(x)-p.size[i]/2)))
  return Math.abs(Math.max(Math.abs(v[1])-p.size[1]/2,Math.hypot(v[0],v[2])-p.size[0]/2))
}
export function connect(link:Link,a:Endpoint,b:Endpoint,clear:(a:Vector3,b:Vector3,r:number)=>boolean) {
  const end=(e:Endpoint)=>toWorld(e.solid,e.local)
  const pa=end(a),pb=end(b)
  const axis=Vector3.FromArray(link.axis).applyRotationQuaternion(a.solid.mesh.rotationQuaternion!).normalize()
  const constraint=link.kind==='rope'?undefined:joint(a.solid,b.solid,Vector3.Center(pa,pb),axis,link.kind==='hinge')
  let force=0, broken=false, obstructed=false
  const area=section(link.diameter).area
  function apply(dt:number) {
    if(link.kind!=='rope'||broken) return
    const x=end(a),y=end(b),delta=y.subtract(x),length=delta.length()
    if(length<1e-8) {force=0;return}
    const dir=delta.scale(1/length)
    if(!clear(x,y,link.diameter/2)) {force=0;broken=true;obstructed=true;return}
    const first=pointResponse(a.solid,x,dir),last=pointResponse(b.solid,y,dir)
    force=tension(length,link.rest,Vector3.Dot(last.velocity.subtract(first.velocity),dir),
      first.inverseMass+last.inverseMass,dt,materials.rope.modulus*area)
    if(force>materials.rope.strength*area*materials.rope.knotEfficiency) {broken=true;return}
    if(force>0) {
      const impulse=dir.scale(force*dt)
      a.solid.body.applyImpulse(impulse,x)
      b.solid.body.applyImpulse(impulse.negate(),y)
    }
  }
  return {link,a,b,apply,get force(){return force},get obstructed(){return obstructed},get broken(){return broken},dispose(){constraint?.dispose()}}
}
