import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { pieceIdentity,type RigidPiece } from '../world/rigid-piece'
import type { Yard } from '../world/yard'
import { nearFace,type ContactSelection } from '../physics/push'
import type { HandTask } from '../labor/workforce'

export function teamTools(root:HTMLElement,yard:()=>Yard,selection:()=>ContactSelection,
  choose:(piece:RigidPiece,point:Vector3)=>void,feedback:(s:string)=>void) {
  const panel=document.createElement('details')
  panel.name='attrezzi'
  panel.innerHTML=`<summary>Squadra</summary><div class="rig-controls">
    <div class="crew-roster" role="group" aria-label="Seleziona un operaio"></div>
    <label for="crew-task">Compito</label><select id="crew-task">
      <option value="push">Spingi il punto scelto</option><option value="hold">Sostieni il punto</option>
      <option value="haul">Tira la corda</option><option value="porter">Trasporta il palo</option>
      <option value="carry">Cammina al punto</option></select>
    <label class="pitch">Inclinazione della spinta (°)<input class="pitch-value" type="number" step="any" min="-90" max="90" value="0"></label>
    <div class="rope-choice"><label for="crew-line">Corda da tirare</label><select id="crew-line"></select></div>
    <div class="destination"><small>Tocca la destinazione sul terreno o inserisci le coordinate.</small>
      <div class="coordinates"><label>X destinazione (m)<input class="dest-x" type="number" step="any" min="-12" max="12" value="0"></label>
      <label>Z destinazione (m)<input class="dest-z" type="number" step="any" min="-12" max="12" value="0"></label></div></div>
    <small class="crew-target"></small><button class="face">Punto vicino all’operaio</button>
    <div class="rig-actions"><button class="order">Assegna compito</button><button class="rest">Ferma operaio</button></div>
    <small class="crew-reading"></small></div>`
  root.prepend(panel)
  const el=<T extends HTMLElement>(s:string)=>panel.querySelector<T>(s)!
  const task=el<HTMLSelectElement>('#crew-task'), line=el<HTMLSelectElement>('#crew-line')
  const x=el<HTMLInputElement>('.dest-x'),z=el<HTMLInputElement>('.dest-z')
  const pitch=el<HTMLInputElement>('.pitch-value')
  let selected=0
  const buttons=yard().crew.map((w,i)=>{
    const b=document.createElement('button')
    b.onclick=()=>{selected=i;refresh()}
    el('.crew-roster').append(b)
    b.setAttribute('aria-label',w.mesh.name)
    return b
  })
  function refresh() {
    if (!panel.open) return
    const site=yard(), work=site.works
    buttons.forEach((b,i)=>{
      const label=site.crew[i].mesh.name+' · '+work.label(i)
      if (b.textContent!==label) b.textContent=label
      b.setAttribute('aria-pressed',String(i===selected))
    })
    const walking=task.value==='carry', travel=walking||task.value==='porter'
    const hauling=task.value==='haul', pushing=task.value==='push'
    el('.pitch').hidden=!pushing
    el('.rope-choice').hidden=!hauling; el('.destination').hidden=!travel
    const links=[...site.connections.links.values()].filter(l=>l.kind==='rope'&&!l.grip)
    const ids=links.map(l=>l.id).join(',')
    if (line.dataset.ids!==ids) {
      const was=line.value
      line.replaceChildren(new Option('Nuova, sul punto scelto',''),...links.map(l=>new Option('Corda '+l.id,String(l.id))))
      if (links.some(l=>String(l.id)===was)) line.value=was
      line.dataset.ids=ids
    }
    const p=selection().piece
    el('.face').hidden=walking || (hauling && !!line.value)
    el('.crew-target').textContent=walking?'':hauling&&line.value?'Avvicinati all’ultimo capo della corda scarica.':
      'Punto su '+(p.assembly?.label??p.spec.label)
    const e=work.efforts[selected], job=work.jobs[selected]
    const tension=job?.kind==='haul'&&job.line?' · Tiro '+Math.round(job.line.tension)+' N':''
    el('.crew-reading').textContent=`Fatica ${Math.round(e.fatigue*100)}% · Forza ${Math.round(e.force)} N · Potenza ${Math.round(e.power)} W · Lavoro ${Math.round(e.work)} J${tension}`
    el<HTMLButtonElement>('.order').disabled=!!site.terminal || (pushing && (!pitch.value || !pitch.validity.valid)) || (travel && (!x.value || !z.value || !x.validity.valid || !z.validity.valid))
    el<HTMLButtonElement>('.rest').disabled=!work.planned(selected)
  }
  el('.face').onclick=()=>{
    const s=yard(),w=s.crew[selected],p=selection().piece
    const parts=s.pieces.filter(part=>pieceIdentity(part).id===pieceIdentity(p).id)
    const hits=parts.flatMap(piece=>{
      const point=nearFace(w,piece,s.solver)
      return point?[{piece,point}]:[]
    }).sort((a,b)=>Vector3.DistanceSquared(a.point,w.mesh.position)-Vector3.DistanceSquared(b.point,w.mesh.position))
    if (hits.length) choose(hits[0].piece,hits[0].point)
    else feedback('Superficie coperta dalla posizione dell’operaio.')
  }
  el('.order').onclick=()=>{
    try {
      const s=yard(),act=task.value as HandTask|'carry'
      if (act==='carry') s.works.assign(act,selected,x.valueAsNumber,z.valueAsNumber)
      else s.works.hands(act,selected,selection(),x.valueAsNumber||0,z.valueAsNumber||0,
        act==='haul'?s.connections.links.get(Number(line.value)):undefined,Infinity,act==='push'?pitch.valueAsNumber:0)
      feedback(s.crew[selected].mesh.name+' · compito assegnato.')
    } catch (e) {feedback(e instanceof Error?e.message:'Ordine non eseguibile.')}
    refresh()
  }
  el('.rest').onclick=()=>{yard().works.stop(selected);refresh()}
  panel.ontoggle=task.onchange=line.onchange=x.oninput=z.oninput=pitch.oninput=refresh
  return {refresh,worker(i:number){selected=i;panel.open=true;refresh()},reset(){selected=0;task.value='push';pitch.value=x.value=z.value='0';refresh()},
    pick(px:number,pz:number){if(panel.open){x.value=String(Number(px.toFixed(3)));z.value=String(Number(pz.toFixed(3)));refresh()}}}
}
