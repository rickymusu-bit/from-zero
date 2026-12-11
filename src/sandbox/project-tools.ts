import { decodeProject, EditHistory, projectKey } from './persistence'
import type { Project } from './project'
import type { SandboxWorld } from './world'
import type { Triple } from '../science/solids'

export function projectTools(ui:HTMLElement,world:SandboxWorld,p:Project,selected:()=>string,
  install:(next:Project)=>void,adopt:()=>void,feedback:(s:string)=>void) {
  const history=new EditHistory(p), group=new Set<string>()
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>ui.querySelector<T>('#'+id)!
  let editing=true
  function mode(edit:boolean) {
    editing=edit
    for(const key of ['load','save','groupAdd','groupClear','groupMove','hz'])el(key).disabled=!edit
    el('adopt').disabled=edit
    el('undo').disabled=!edit||!history.canUndo;el('redo').disabled=!edit||!history.canRedo
    el('groupCount').textContent=group.size+' pezzi selezionati'
    el<HTMLSelectElement>('hz').value=String(p.hz??60)
  }
  const record=()=>{history.record(p);mode(editing)}
  const cmd=(key:string,run:()=>void)=>{el(key).onclick=()=>{try{run()}catch(e){feedback((e as Error).message)}}}
  cmd('undo',()=>{install(history.move(-1));mode(true);feedback('Modifica annullata.')})
  cmd('redo',()=>{install(history.move(1));mode(true);feedback('Modifica ripetuta.')})
  cmd('save',()=>{const json=JSON.stringify(p);decodeProject(json);localStorage.setItem(projectKey,json);feedback('Progetto salvato su questo dispositivo.')})
  cmd('load',()=>{
    const json=localStorage.getItem(projectKey)
    if(!json)throw Error('Nessun progetto salvato.')
    install(decodeProject(json));record();feedback('Progetto caricato.')
  })
  cmd('adopt',adopt)
  cmd('groupAdd',()=>{if(!selected())throw Error('Scegli prima un pezzo in Solidi.');group.add(selected());mode(true)})
  cmd('groupClear',()=>{group.clear();mode(true)})
  cmd('groupMove',()=>{
    if(!group.size)throw Error('Includi almeno un pezzo.')
    if(p.links?.some(l=>group.has(l.a.part)!==group.has(l.b.part)))throw Error('Includi entrambi i pezzi collegati o scollegali.')
    const delta=[0,1,2].map(i=>el<HTMLInputElement>('delta'+i).valueAsNumber)
    const next=structuredClone(p),moved=next.parts.filter(s=>group.has(s.id))
    for(const s of moved)world.remove(s.id)
    try{
      for(const s of moved){s.position=s.position.map((v,i)=>v+delta[i]) as Triple;world.put(s)}
    }catch(e){world.restore(p);throw e}
    install(next);record();feedback('Selezione spostata.')
  })
  el<HTMLSelectElement>('hz').onchange=()=>{
    const next={...p,hz:Number(el<HTMLSelectElement>('hz').value) as 60|120}
    install(next);record()
  }
  return {mode,record,prune(){for(const id of group)if(!p.parts.some(s=>s.id===id))group.delete(id);mode(editing)}}
}
