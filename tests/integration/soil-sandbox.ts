import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { createRuntime } from '../../src/physics/runtime'
import { SandboxWorld } from '../../src/sandbox/world'
import type { GroundKind } from '../../src/science/soil'
import type { Part } from '../../src/sandbox/project'

const rt=await createRuntime(document.querySelector('canvas')!)
const dt=Number(new URLSearchParams(location.search).get('dt'))
rt.scene.getPhysicsEngine()!.setTimeStep(dt)
const w=new SandboxWorld(rt.scene,new StandardMaterial('Terra',rt.scene))
const mass=()=>w.grid.mass.reduce((a,b)=>a+b,0)+w.earth.stock
const block:Part={id:'pietra',shape:'box',size:[.5,1000/(2600*.25),.5],material:'stone',angles:[0,0,0],position:[0,1000/(2600*.25)/2,0]}
function reset(kind:GroundKind) {
  w.restore({version:1,air:false,parts:[],ground:{kind,stock:0,columns:[]}})
}
function load(kind:GroundKind) {
  reset(kind)
  const b=w.put(block)
  for(let i=0;i<Math.round(3/dt);i++)w.step(dt)
  return {surface:w.grid.surface(0,0),height:b.mesh.position.y,balance:mass()-829440}
}
try {
  const compact=load('compact'),sand=load('sand'),rock=load('rock')
  reset('compact')
  // The perimeter and underside share the same collision geometry as the visible section.
  const engine=rt.scene.getPhysicsEngine()!
  const side=engine.raycast(new Vector3(-13,-.45,0),new Vector3(-11,-.45,0))
  const sideX=side.hasHit?side.hitPointWorld.x:null
  const bottom=engine.raycast(new Vector3(1,-2,1),new Vector3(1,-.95,1))
  const bottomY=bottom.hasHit?bottom.hitPointWorld.y:null
  const perched=w.seatOnGround({...block,id:'spigolo',size:[2,1,1]},6.75,0)
  w.put(perched);w.remove(perched.id)
  const rampSeat=perched.position[1]
  const b=w.put(block),initial=mass()
  const dug=w.earthwork('dig',0,0,1,.35)
  const ray=rt.scene.getPhysicsEngine()!.raycast(new Vector3(0,2,0),new Vector3(0,-1,0),{ignoreBody:b.body})
  const rayError=Math.abs(ray.hitPointWorld.y-w.grid.surface(0,0))
  const filled=w.earthwork('fill',2,0,.5,.15)
  const leveled=w.earthwork('level',1.8,0,.75,.3)
  const store=w.earth.snapshot(),balance=mass()-initial
  for(let i=0;i<Math.round(1/dt);i++)w.step(dt)
  const fallen=block.position[1]-b.mesh.position.y
  reset('rock')
  let rockRefused=false
  try {w.earthwork('dig',0,0,1,.3)} catch {rockRefused=true}
  reset('compact');w.put(block);w.earthwork('dig',2,0,.5,.1)
  let blocked=false
  try{w.earthwork('fill',0,0,.25,.1)}catch{blocked=true}
  document.querySelector('output')!.textContent=JSON.stringify({dt,compact,sand,rock,dug,filled,leveled,stock:store.stock,balance,sideX,bottomY,rampSeat,rayError,fallen,rockRefused,blocked})
}catch(e){document.querySelector('output')!.textContent=String(e);throw e}
finally{w.dispose();rt.dispose()}
