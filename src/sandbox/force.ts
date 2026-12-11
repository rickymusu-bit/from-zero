import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { SandboxWorld } from './world'
import type { Anchor } from './measures'
import type { Attachment, Project } from './project'
import type { Triple } from '../science/solids'
export function forceTools(ui:HTMLElement,w:SandboxWorld,project:Project,feedback:(s:string)=>void) {
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const field=el<HTMLSelectElement>('forceBody')
  const input=(id:string)=>el<HTMLInputElement>(id)
  const triple=(prefix:string)=>[0,1,2].map(i=>input(prefix+i).valueAsNumber) as Triple
  let force:{a:Attachment;v:Vector3}|undefined,picking=false,editing=true
  function mode(edit:boolean) {
    editing=edit
    el('forceStart').disabled=edit||!field.value
    el('forceStop').disabled=!force
    el('forcePick').disabled=edit
    el('forceState').textContent=force?'Forza esterna '+force.v.length().toFixed(1)+' N':'Forza esterna 0 N'
  }
  function list() {
    const old=field.value
    field.replaceChildren(...project.parts.map((p,i)=>new Option('Pezzo '+(i+1),p.id)))
    if(project.parts.some(p=>p.id===old))field.value=old
    mode(editing)
  }
  el('forcePick').onclick=()=>{picking=true;feedback('Tocca un punto del corpo nella vista.')}
  el('forceStart').onclick=()=>{
    const a={part:field.value,point:triple('forcePoint')},v=Vector3.FromArray(triple('direction')),n=input('newtons').valueAsNumber
    const p=project.parts.find(p=>p.id===a.part)
    const radius=p?p.size[0]/2:0
    const outside=p?.shape==='sphere'?Math.hypot(...a.point)>radius+.004:
      p?.shape!=='box'&&Math.hypot(a.point[0],a.point[2])>radius+.004
    if(!p||outside||!a.point.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=p.size[i]/2+.004)||
       !Number.isFinite(n+v.length())||v.length()<1e-8||n<=0||n>1e6) {
      feedback('Indica un punto nel pezzo, una direzione e una forza positiva fino a 1 MN.');return
    }
    force={a,v:v.normalize().scale(n)};mode(editing);feedback('Forza attiva durante i passi del solver.')
  }
  const stop=()=>{force=undefined;picking=false;mode(editing)}
  el('forceStop').onclick=stop
  function stats() {
    if(!el<HTMLDetailsElement>('science').open)return
    const beam=w.beams.get(field.value)
    const s=w.bind({part:field.value,point:triple('forcePoint')})?.solid
    const center=beam&&!beam.broken?Vector3.Center(beam.parts[0].mesh.position,beam.parts[1].mesh.position):s?.mesh.position
    const velocity=beam&&!beam.broken?Vector3.Center(beam.parts[0].body.getLinearVelocity(),beam.parts[1].body.getLinearVelocity()):s?.body.getLinearVelocity()
    const format=(v:Vector3)=>v.asArray().map(n=>n.toFixed(4)).join(' / ')
    el('bodyStats').textContent=s?`${beam?.broken?'Centro frammento':'Centro'} (m) ${format(center!)}\nVelocità (m/s) ${format(velocity!)}\nAngolare (rad/s) ${format(s.body.getAngularVelocity())}\nRotazione (°) ${format(s.mesh.rotationQuaternion!.toEulerAngles().scale(180/Math.PI))}`:'Nessun pezzo'
    el('resources').textContent=`${w.parts.size} corpi mobili · ${w.joints.size} collegamenti · ${w.scene.meshes.length} mesh`
  }
  field.onchange=stats
  el<HTMLDetailsElement>('science').ontoggle=stats
  return {list,mode,stats,stop,cancel:()=>{picking=false},apply(dt:number){if(force)w.push(force.a,force.v,dt)},
    pick(a:Anchor){
      if(!picking)return false
      if(!a.part){feedback('Scegli un corpo mobile.');return true}
      field.value=a.part;a.point.forEach((v,i)=>{input('forcePoint'+i).value=String(v)})
      picking=false;feedback('Punto di forza registrato.');return true
    }}
}
