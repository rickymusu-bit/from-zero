import type {PhysicsEngine} from '@babylonjs/core/Physics/v2/physicsEngine'
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {createRuntime} from '../../src/physics/runtime'
import {SandboxWorld} from '../../src/sandbox/world'
import {decodeProject} from '../../src/sandbox/persistence'
import type {Part,Project,Link} from '../../src/sandbox/project'
const dt=Number(new URLSearchParams(location.search).get('dt'))
const rt=await createRuntime(document.querySelector('canvas')!)
rt.scene.getPhysicsEngine()!.setTimeStep(dt)
const w=new SandboxWorld(rt.scene,new StandardMaterial('Terra',rt.scene))
const p:Project={version:1,parts:[],air:true,links:[],ground:{kind:'rock',columns:[],stock:0}}
const times:number[]=[],counts:number[][]=[]
try{
  w.restore(p)
  for(let row=0;row<5;row++)for(let col=0;col<6;col++){
    const s:Part={id:'p'+p.parts.length,size:[1.2,.15,.15],position:[-6+col*1.2,.075,-4+row],
      angles:[0,0,0],material:'wood',shape:'box'}
    w.put(s);p.parts.push(s)
    if(col%2===1){
      const l:Link={id:'j'+p.links!.length,kind:'rigid',a:{part:'p'+(p.parts.length-2),point:[.6,0,0]},b:{part:s.id,point:[-.6,0,0]},axis:[1,0,0],diameter:.012,rest:0}
      w.validateLink(l);p.links!.push(l)
    }
  }
  w.links=p.links!
  for(let k=0;k<4;k++){
    w.restore(decodeProject(JSON.stringify(p)));w.begin()
    for(let i=0;i<Math.round(1/dt);i++){
      const t=performance.now();w.step(dt);times.push(performance.now()-t)
    }
    const engine=rt.scene.getPhysicsEngine() as PhysicsEngine
    counts.push([w.parts.size,w.joints.size,w.beams.size,engine.getBodies().length,rt.scene.meshes.length])
  }
  const last=w.snapshot(p), restored=decodeProject(JSON.stringify(last))
  w.restore(restored)
  const poseError=Math.max(...restored.parts.map(s=>Vector3.Distance(w.parts.get(s.id)!.mesh.position,Vector3.FromArray(s.position))))
  const airPart:Part={id:'legno',size:[2,.1,.1],material:'wood',shape:'box',position:[-3,8,1],angles:[0,0,0]}
  w.restore({version:1,air:true,parts:[airPart,{...airPart,id:'riferimento',fragment:true,position:[-3,8,-1]}]})
  w.begin()
  for(const s of w.parts.values())s.body.setLinearVelocity(new Vector3(12,0,0))
  for(let i=0;i<Math.round(.5/dt);i++)w.step(dt)
  const [a,b]=w.beams.get('legno')!.parts
  const difference=Vector3.Center(a.mesh.position,b.mesh.position).subtract(w.parts.get('riferimento')!.mesh.position)
  const airDifference=Math.hypot(difference.x,difference.y,difference.z-2)
  w.dispose()
  const after=[(rt.scene.getPhysicsEngine() as PhysicsEngine).getBodies().length,rt.scene.meshes.length]
  times.sort((a,b)=>a-b)
  document.querySelector('output')!.textContent=JSON.stringify({dt,counts,after,poseError,airDifference,parts:restored.parts.length,links:restored.links?.length,
    p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],max:times.at(-1)})
}catch(e){document.querySelector('output')!.textContent=String(e);throw e}
finally{rt.dispose()}
