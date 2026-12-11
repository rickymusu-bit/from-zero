import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { createRuntime } from '../../src/physics/runtime'
import { SandboxWorld } from '../../src/sandbox/world'
import { anchorAt,resolve } from '../../src/sandbox/measures'
import type { Part } from '../../src/sandbox/project'

const runtime=await createRuntime(document.querySelector('canvas')!)
const dt=Number(new URLSearchParams(location.search).get('dt'))
runtime.scene.getPhysicsEngine()!.setTimeStep(dt)
const world=new SandboxWorld(runtime.scene,new StandardMaterial('Terra',runtime.scene))
function drops(air:boolean) {
  world.restore({version:1,parts:[],air})
  const pieces=(['wood','iron'] as const).map((material,i)=>world.put({
    shape:'sphere',material,id:material,size:[.1,.1,.1],position:[i,18,0],angles:[0,0,0]}))
  const contact=[0,0]
  pieces.forEach((s,i)=>{s.body.setCollisionCallbackEnabled(true);s.body.getCollisionObservable().add(()=>{contact[i] ||= time})})
  const anchor=anchorAt(world,new Vector3(0,18.05,0),'wood')
  let time=0,half=0,anchorY=0
  for(let k=1;k<=Math.round(3/dt);k++) {
    time=k*dt;world.step(dt)
    if(k===Math.round(.5/dt)) {half=pieces[0].mesh.position.y;anchorY=resolve(world,anchor)!.y}
  }
  const left=resolve(world,{part:'wood',point:[.05,0,0]})!
  const right=resolve(world,{part:'iron',point:[-.05,0,0]})!
  const gap=Vector3.Distance(left,right)
  world.remove('wood')
  return {contact,half,anchorY,gap,invalid:!resolve(world,anchor)}
}
const vacuum=drops(false),air=drops(true)
world.restore({version:1,parts:[],air:false})
const common:Part={id:'bloc',material:'wood',shape:'box',size:[.5,.5,.5],position:[5,1.48,1],angles:[0,0,Math.atan(.55)*180/Math.PI]}
const box=world.put(common),disc=world.put({...common,id:'disco',shape:'disc',size:[.6,.12,.6],position:[5,1.48,-1],angles:[90,0,0]})
for(let i=0;i<1/dt;i++) world.step(dt)
const ramp={boxX:box.mesh.position.x,discX:disc.mesh.position.x,omega:disc.body.getAngularVelocity().length()}
world.restore({version:1,parts:[],air:true})
const original=world.put({...common,angles:[0,0,0],position:[0,2,0]})
let collision=false, invalidSize=false, buried=false
try { world.put({...original.p,id:'copia'}) } catch { collision=true }
try { world.put({...original.p,size:[0,1,1]}) } catch { invalidSize=true }
try { world.put({...original.p,id:'sepolto',position:[10,.5,0]}) } catch {buried=true}
const rejected={collision,invalidSize,buried,count:world.parts.size,y:world.parts.get('bloc')!.mesh.position.y}
world.dispose();runtime.dispose()
document.querySelector('output')!.textContent=JSON.stringify({dt,vacuum,air,ramp,rejected})
