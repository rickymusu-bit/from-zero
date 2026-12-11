import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Link, Part, Project } from './project'
import type { SandboxWorld } from './world'
import type { Triple } from '../science/solids'
import { surfaceError,toWorld,tuple } from './structure'

// Use the centre of a supporting face when several points share the extreme.
function support(p:Part,direction:Vector3) {
  const d=direction.applyRotationQuaternion(rotation(p).conjugate())
  const sign=(v:number)=>Math.abs(v)<1e-5?0:Math.sign(v)
  const [x,y,z]=p.size
  if(p.shape==='box')return new Vector3(sign(d.x)*x/2,sign(d.y)*y/2,sign(d.z)*z/2)
  if(p.shape==='sphere')return d.normalize().scale(x/2)
  const radius=Math.hypot(d.x,d.z), k=radius<1e-5?0:x/(2*radius)
  return new Vector3(d.x*k,sign(d.y)*y/2,d.z*k)
}
const rotation=(p:Part)=>Quaternion.FromEulerVector(Vector3.FromArray(p.angles).scale(Math.PI/180))
function facingPoint(p:Part,toward:Vector3) {
  const d=toward.applyRotationQuaternion(rotation(p).conjugate()).normalize()
  const [x,y,z]=p.size
  const side=Math.hypot(d.x,d.z)
  const scale=p.shape==='box'?Math.max(Math.abs(d.x)/x,Math.abs(d.y)/y,Math.abs(d.z)/z):
    p.shape==='sphere'?1/x:Math.max(side/x,Math.abs(d.y)/y)
  return d.scale(.5/scale)
}
export function seated(p:Part,point:Vector3,normal:Vector3) {
  const offset=support(p,normal.negate()).applyRotationQuaternion(rotation(p))
  return tuple(point.add(normal.scale(.001-Vector3.Dot(offset,normal))))
}

export function joinAt(world:SandboxWorld,project:Project,source:Part,target:string,local:Triple,normal:Vector3,
  kind:Link['kind'],axis:Triple) {
  if(target===source.id)throw Error('Tocca un secondo pezzo.')
  const links=project.links??[]
  if(links.length>=120)throw Error('Limite della scena: 120 collegamenti.')
  const other=world.parts.get(target)!,rope=kind==='rope'
  const direction=rope?other.mesh.position.subtract(Vector3.FromArray(source.position)):normal.negate()
  const targetPoint=rope?facingPoint(other.p,direction.negate()):Vector3.FromArray(local)
  const end=toWorld(other,targetPoint)
  const q=rotation(source)
  let anchor=rope?facingPoint(source,direction):support(source,direction)
  const offset=anchor.applyRotationQuaternion(q)
  const contact=end.add(normal.scale(.001))
  let position=contact.subtract(offset)
  if(!rope){
    // Align centres along the face when the tapped point fits on both
    // faces. A low tap on a resting box then leaves both feet on the floor.
    const center=world.parts.get(target)!.mesh.position
    const lateral=center.subtract(end)
    lateral.subtractInPlace(normal.scale(Vector3.Dot(lateral,normal)))
    const centered=position.add(lateral)
    const atTap=contact.subtract(centered).applyRotationQuaternion(q.conjugate())
    if(surfaceError(source,tuple(atTap))<.0005){anchor=atTap;position=centered}
  }
  const moving=!rope&&Vector3.Distance(position,Vector3.FromArray(source.position))>.002
  if(moving&&links.some(l=>l.a.part===source.id||l.b.part===source.id))
    throw Error('Questo pezzo è già collegato. Scegli come primo pezzo quello libero.')
  const next={...source,position:moving?tuple(position):source.position}
  if(moving)world.put(next)
  try {
    const start=toWorld(world.parts.get(source.id)!,anchor)
    const link:Link={id:crypto.randomUUID(),kind,a:{part:source.id,point:tuple(anchor)},b:{part:target,point:tuple(targetPoint)},
      axis,rest:rope?Vector3.Distance(start,end)+.1:0,diameter:.012}
    world.validateLink(link)
    links.push(link);world.links=project.links=links
    project.parts[project.parts.findIndex(p=>p.id===source.id)]=next
  } catch(error) {
    if(moving)world.put(source,false)
    throw error
  }
}

export function keepFooting(world:SandboxWorld,old:Part,next:Part):Part {
  const lower=(p:Part)=>support(p,Vector3.Down()).applyRotationQuaternion(rotation(p)).y
  const gap=old.position[1]+lower(old)-world.grid.surface(old.position[0],old.position[2])
  if(Math.abs(gap)>.03)return next
  const position=[...next.position] as Triple
  position[1]+=lower(old)-lower(next)
  return {...next,position}
}
