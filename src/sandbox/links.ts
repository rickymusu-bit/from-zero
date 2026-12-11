import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import type { Triple } from '../science/solids'
import type { SandboxWorld } from './world'
import type { Link, Project } from './project'
import { resolve } from './measures'
import type { Anchor } from './measures'
import { axisFields } from './panel'

const names={rigid:'Unione rigida',hinge:'Cerniera',rope:'Corda'}
export const linkPanel=`<fieldset id="linkEditor"><label>Collegamento<select id="kind"><option value="rigid">Unione rigida</option><option value="hinge">Cerniera</option><option value="rope">Corda</option></select></label>
  ${['A','B'].map(k=>`<label>Pezzo ${k}<select id="body${k}"></select></label><div class="axes">${axisFields('anchor'+k,[0,0,0])}</div><button id="pick${k}">Tocca superficie ${k}</button>`).join('')}
  <div id="jointAxis"><h3>Asse locale del pezzo A</h3><div class="axes">${axisFields('axis',[0,1,0])}</div></div>
  <div id="ropeFields" hidden><label>Lasco aggiunto · m<input id="slack" type="number" step="any" value="0.1"></label>
  <label>Diametro · m<input id="ropeDiameter" type="number" step="any" value="0.012"></label></div>
  <button id="join">Collega</button></fieldset><div id="linkList"></div><output id="stress"></output>`

export function linkTools(root:HTMLElement,world:SandboxWorld,project:Project,feedback:(s:string)=>void,changed:()=>void) {
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>root.querySelector<T>('#'+id)!
  const sel=(id:string)=>el<HTMLSelectElement>(id)
  const inp=(id:string)=>el<HTMLInputElement>(id)
  const xyz=(id:string)=>[0,1,2].map(i=>inp(id+i).valueAsNumber) as Triple
  let picking='',editing=true
  const lines=new Map<string,LinesMesh>()
  const links=()=>project.links??(project.links=[])
  function list() {
    for(const k of ['A','B']) {
      const field=sel('body'+k),old=field.value
      field.replaceChildren(...project.parts.map((p,i)=>new Option('Pezzo '+(i+1),p.id)))
      if(project.parts.some(p=>p.id===old)) field.value=old
      else if(k==='B'&&project.parts.length>1) field.selectedIndex=1
    }
    el('linkList').replaceChildren(...links().map((l,i)=>{
      const row=document.createElement('div'), label=document.createElement('span'),remove=document.createElement('button')
      label.textContent=names[l.kind]+' '+(i+1)+' '
      remove.textContent='Scollega';remove.disabled=!editing
      remove.onclick=()=>{links().splice(i,1);changed();list();draw()}
      row.append(label,remove);return row
    }))
  }
  function draw() {
    const ids=new Set<string>()
    for(const l of links()) {
      if(world.joints.get(l.id)?.broken) continue
      const a=resolve(world,l.a),b=resolve(world,l.b)
      if(!a||!b)continue
      const mid=Vector3.Center(a,b)
      if(l.kind==='rope') mid.y-=Math.sqrt(Math.max(0,l.rest**2-Vector3.DistanceSquared(a,b)))/2
      else mid.y+=.035
      ids.add(l.id)
      const line=MeshBuilder.CreateLines(l.id,{points:[a,mid,b],instance:lines.get(l.id),updatable:true},world.scene)
      line.isPickable=false;line.color=Color3.FromHexString(l.kind==='rope'?'#d18b36':'#6dc1c1')
      lines.set(l.id,line)
    }
    for(const [id,line] of lines) if(!ids.has(id)){line.dispose();lines.delete(id)}
    el('stress').textContent=[...world.beams.values()].map(b=>'Sezione '+(b.broken?'ceduta':(100*b.utilization).toFixed(1)+'%'))
      .concat([...world.joints.values()].filter(j=>j.link.kind==='rope').map(j=>j.obstructed?'Corda rilasciata per ostacolo':j.broken?'Corda rotta':'Trazione '+j.force.toFixed(1)+' N'))
      .concat([...world.damage.values()].filter(get=>get()>.05).map(get=>'Indice di urto '+get().toFixed(2))).join(' · ')
  }
  sel('kind').onchange=()=>{
    el('jointAxis').hidden=sel('kind').value!=='hinge';el('ropeFields').hidden=sel('kind').value!=='rope'
  }
  el('jointAxis').hidden=true
  for(const k of ['A','B']) el('pick'+k).onclick=()=>{picking=k;feedback('Tocca il punto '+k+' su un pezzo.')}
  el('join').onclick=()=>{
    try {
      const a={part:sel('bodyA').value,point:xyz('anchorA')},b={part:sel('bodyB').value,point:xyz('anchorB')}
      const pa=resolve(world,a),pb=resolve(world,b)
      if(!pa||!pb) throw Error('Crea e scegli due pezzi.')
      const kind=sel('kind').value as Link['kind']
      if(links().length>=120)throw Error('Limite della scena: 120 collegamenti.')
      const link:Link={id:crypto.randomUUID(),kind,a,b,axis:kind==='hinge'?xyz('axis'):[0,1,0],
        rest:kind==='rope'?Vector3.Distance(pa,pb)+inp('slack').valueAsNumber:0,
        diameter:kind==='rope'?inp('ropeDiameter').valueAsNumber:.012}
      world.validateLink(link)
      links().push(link);world.links=links()
      changed();list();draw();feedback('Collegamento aggiunto.')
    }catch(e){feedback((e as Error).message)}
  }
  return {list,draw,cancel:()=>{picking=''},mode(edit:boolean){editing=edit;el<HTMLFieldSetElement>('linkEditor').disabled=!edit;list()},
    pick(a:Anchor) {
      if(!picking||!editing)return false
      if(!a.part){feedback('Scegli una superficie del pezzo.');return true}
      sel('body'+picking).value=a.part
      a.point.forEach((v,i)=>{inp('anchor'+picking+i).value=String(v)})
      feedback('Punto '+picking+' registrato.');picking=''
      return true
    },
  }
}
