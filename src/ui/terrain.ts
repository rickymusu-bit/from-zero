import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { Yard } from '../world/yard'
import type { EarthAction } from '../terrain/earthworks'
import { trenchSeat } from '../terrain/embedment'
import type { RigidPiece } from '../world/rigid-piece'

export function terrainTools(root: HTMLElement, scene: Scene, yard:()=>Yard, selected:()=>RigidPiece,
  stopPush:()=>void, feedback:(s:string)=>void) {
  const panel=document.createElement('details')
  panel.name='attrezzi'
  panel.innerHTML=`<summary>Lavori di terra</summary><div class="rig-controls">
    <label for="earth-worker">Lavoratore</label><select id="earth-worker" class="worker"></select>
    <label for="earth-action">Azione sul terreno</label><select id="earth-action" class="earth-action"><option value="dig">Scava</option>
    <option value="carry">Cammina al punto</option><option value="deposit">Deposita</option>
    <option value="level">Livella</option><option value="compact">Compatta</option></select>
    <small>Tocca il terreno o scegli le coordinate in metri.</small>
    <div class="coordinates"><label>X (m)<input class="x" type="number" step="0.25" min="-12" max="12"></label>
    <label>Z (m)<input class="z" type="number" step="0.25" min="-12" max="12"></label></div>
    <output class="earth-reading"></output><output class="carried"></output>
    <div class="rig-actions"><button class="start-earth">Assegna lavoro</button><button class="stop-earth">Interrompi</button></div>
    <small class="earth-state"></small></div>`
  root.append(panel)
  const el=<T extends HTMLElement>(c:string)=>panel.querySelector<T>('.'+c)!
  const worker=el<HTMLSelectElement>('worker'), action=el<HTMLSelectElement>('earth-action')
  const x=el<HTMLInputElement>('x'), z=el<HTMLInputElement>('z')
  yard().crew.forEach((w,i)=>worker.add(new Option(w.mesh.name,String(i))))
  const points=(cx:number,cz:number)=>Array.from({length:25},(_,j)=>{
    const a=2*Math.PI*j/24,px=cx+0.125*Math.cos(a),pz=cz+0.125*Math.sin(a)
    return new Vector3(px,yard().grid.surface(px,pz)+0.01,pz)
  })
  const marker=MeshBuilder.CreateLines('Punto di lavoro',{points:points(0,0),updatable:true},scene)
  marker.color=Color3.FromHexString('#ffdd80')
  marker.isPickable=false
  const fmt=(n:number,d:number)=>n.toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d})
  const valid=()=>x.value!=='' && z.value!=='' && x.validity.valid && z.validity.valid
  function refresh() {
    marker.isVisible=panel.open && valid()
    if (!panel.open) return
    const {grid,pressure,works}=yard()
    const i=grid.index(x.valueAsNumber||0,z.valueAsNumber||0)
    if (marker.isVisible) MeshBuilder.CreateLines(marker.name,{points:points(grid.x(i),grid.z(i)),instance:marker},scene)
    const seat=trenchSeat(grid,selected())
    el('earth-reading').textContent=valid()? `Quota ${fmt(grid.height(i),3)} m · portanza ${fmt(grid.bearing(i)/1000,1)} kPa · pressione ${fmt((pressure.readings.get(i)??0)/1000,1)} kPa`+
      (grid.mass[i]<1e-6?' · Fondo scavabile raggiunto':'')+
      (seat && seat.depth>0.005?` · Palo in trincea ${fmt(seat.depth,2)} m, tiro trasversale stimato ${fmt(seat.transverseLimit,0)} N per semipalo`:''):'Coordinate fuori griglia.'
    el('carried').textContent=`Terra in carico · ${fmt(works.loads[Number(worker.value)],2)} / 18 kg`
    el('earth-state').textContent=works.order ? 'Ordine attivo · '+yard().crew[works.order.worker].mesh.name : ''
    el<HTMLButtonElement>('stop-earth').disabled=!works.order
    el<HTMLButtonElement>('start-earth').disabled=!valid() || !!yard().terminal
  }
  function choose(px:number,pz:number) {
    const g=yard().grid,i=g.index(px,pz)
    x.value=String(g.x(i));z.value=String(g.z(i));refresh()
  }
  function reset() {
    worker.value='0';action.value='dig'
    const pos=yard().crew[0].mesh.position
    choose(pos.x+0.6,pos.z)
  }
  el('start-earth').onclick=()=>{
    if (!valid()) return
    stopPush()
    yard().works.assign(action.value as EarthAction,Number(worker.value),x.valueAsNumber,z.valueAsNumber)
    feedback('Ordine di terra assegnato. Il lavoro avanza nel tempo simulato.')
    refresh()
  }
  el('stop-earth').onclick=()=>{yard().works.stop();feedback('Ordine di terra interrotto.');refresh()}
  panel.ontoggle=refresh
  x.oninput=z.oninput=worker.onchange=refresh
  reset()
  return {refresh,reset,pick(px:number,pz:number){if(panel.open) choose(px,pz)},dispose(){marker.dispose()}}
}
