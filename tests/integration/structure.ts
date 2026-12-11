import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3,Quaternion } from '@babylonjs/core/Maths/math.vector'
import { createRuntime } from '../../src/physics/runtime'
import { SandboxWorld } from '../../src/sandbox/world'
import { resolve } from '../../src/sandbox/measures'
import type { Part,Link,Attachment } from '../../src/sandbox/project'
import type { Triple } from '../../src/science/solids'
const rt=await createRuntime(document.querySelector('canvas')!)
const dt=Number(new URLSearchParams(location.search).get('dt'))
rt.scene.getPhysicsEngine()!.setTimeStep(dt)
const w=new SandboxWorld(rt.scene,new StandardMaterial('Terra',rt.scene))
const part=(id:string,size:Triple,position:Triple,extra:Partial<Part>={}):Part=>({id,size,position,angles:[0,0,0],material:'wood',shape:'box',...extra})
const at=(part:string,point:Triple):Attachment=>({part,point})
const link=(kind:Link['kind'],a:Attachment,b:Attachment,axis:Triple=[0,0,1],rest=1):Link=>({id:'j',kind,a,b,axis,rest,diameter:.012})
const gap=(l:Link)=>Vector3.Distance(resolve(w,l.a)!,resolve(w,l.b)!)
function build(parts:Part[],links:Link[]) {
  w.restore({version:1,parts:[],air:false})
  parts.forEach(p=>w.put(p))
  links.forEach(l=>w.validateLink(l))
  w.links=links;w.begin()
}
function rigid(material:Part['material']) {
  const a=part('a',[1,.2,.2],[0,.1,0]),b=part('b',[1,.2,.2],[.6,.1,.4],{angles:[0,90,0],material})
  const l=link('rigid',at('a',[.5,0,0]),at('b',[.4,0,-.1]))
  build([a,b],[l])
  const relative=()=>w.parts.get('a')!.mesh.rotationQuaternion!.conjugate().multiply(w.parts.get('b')!.mesh.rotationQuaternion!)
  const q=relative()
  let drift=0, angle=0
  for(let i=0;i<Math.round(10/dt);i++){
    w.push(at('b',[-.5,0,0]),new Vector3(8,0,0),dt);w.step(dt)
    drift=Math.max(drift,gap(l));angle=Math.max(angle,2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(q.normalize(),relative().normalize()))))*180/Math.PI)
  }
  return {drift,angle}
}
function cycle() {
  const parts=[part('A',[.4,.4,.4],[0,.2,0]),part('B',[.4,.4,.4],[.4,.2,0]),
    part('C',[.4,.4,.4],[.4,.2,.4]),part('D',[.4,.4,.4],[0,.2,.4])]
  const links=[link('rigid',at('A',[.2,0,0]),at('B',[-.2,0,0])),link('rigid',at('B',[0,0,.2]),at('C',[0,0,-.2])),
    link('rigid',at('C',[-.2,0,0]),at('D',[.2,0,0])),link('rigid',at('D',[0,0,-.2]),at('A',[0,0,.2]))]
  links.forEach((l,i)=>{l.id='c'+i})
  build(parts,links)
  let drift=0
  for(let i=0;i<10/dt;i++){w.push(at('A',[0,.2,0]),new Vector3(3,0,1),dt);w.step(dt);drift=Math.max(drift,...links.map(gap))}
  return drift
}
function hinge(wheel:boolean) {
  const base=part('a',[1,1.4,1],[0,.7,0])
  const b=wheel?part('b',[.8,.12,.8],[.56,.7,0],{shape:'disc',angles:[0,0,90]}):part('b',[.9,.18,.18],[.95,.7,0])
  const l=link('hinge',at('a',[.5,0,0]),at('b',wheel?[0,.06,0]:[-.45,0,0]),wheel?[1,0,0]:[0,0,1])
  build([base,b],[l])
  let drift=0,omega=0,low=.7
  for(let i=0;i<Math.round(1/dt);i++) {
    if(wheel&&i*dt<.25) w.push(at('b',[.4,0,0]),new Vector3(0,0,70),dt)
    w.step(dt);drift=Math.max(drift,gap(l));omega=Math.max(omega,w.parts.get('b')!.body.getAngularVelocity().length());low=Math.min(low,w.parts.get('b')!.mesh.position.y)
  }
  return {drift,omega,low}
}
function beam(material:Part['material'],shape:Part['shape']) {
  const round=shape==='cylinder'
  const half=round?1:2
  const p=part('beam',round?[.08,2,.08]:[2*half,.08,.08],[0,12,0],{shape,material,angles:round?[0,0,-90]:[0,0,0]})
  const extension=part('tab',[.16,.16,.16],[half+.08,12,0],{material})
  const point=(x:number):Triple=>round?[0,x,0]:[x,0,0]
  const l=link('rigid',at('beam',point(half)),at('tab',[-.08,0,0]))
  build([p,extension],[l])
  const b=w.beams.get('beam')!
  const push=(x:number,f:number)=>w.push(at('beam',point(x)),new Vector3(0,f,0),dt)
  const load=(f:number)=>{push(-.95*half,-f);push(.95*half,-f);push(-.05*half,f);push(.05*half,f);w.step(dt)}
  for(let i=0;i<Math.round(.25/dt);i++)load(100/half)
  const survived=!b.broken, moment=b.peakMoment, mass=b.parts.reduce((n,s)=>n+s.mass,0)
  for(let i=0;i<Math.round(.12/dt)&&!b.broken;i++) load(material==='iron'?100000:4500)
  w.step(dt)
  return {survived,moment,highMoment:b.peakMoment,utilization:b.utilization,broken:b.broken,attached:w.joints.get('j')!.a.solid===b.parts[1],drift:gap(l),mass}
}
function rope() {
  const a=part('a',[.4,.4,.4],[0,8,0]),b=part('b',[.4,.4,.4],[1.4,8,0])
  const l=link('rope',at('a',[.2,0,0]),at('b',[-.2,0,0]),[1,0,0],1.2)
  build([a,b],[l]);w.step(dt)
  const j=w.joints.get('j')!, slack=j.force
  let peak=0
  for(let i=0;i<Math.round(.7/dt);i++){
    w.push(at('b',[.2,0,0]),new Vector3(150,0,0),dt);w.step(dt);peak=Math.max(peak,j.force)
  }
  const dragged=w.parts.get('a')!.mesh.position.x
  for(let i=0;i<Math.round(.3/dt)&&!j.broken;i++){
    w.push(at('b',[.2,0,0]),new Vector3(30000,0,0),dt);w.step(dt)
  }
  return {slack,peak,dragged,broken:j.broken}
}
try {
  const result={dt,cycle:cycle(),wood:rigid('wood'),iron:rigid('iron'),pendulum:hinge(false),wheel:hinge(true),beam:beam('wood','box'),pole:beam('iron','cylinder'),rope:rope()}
  document.querySelector('output')!.textContent=JSON.stringify(result)
}catch(e){document.querySelector('output')!.textContent=String(e);throw e}
finally{w.dispose();rt.dispose()}
