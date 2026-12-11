import type { GroundKind } from '../science/soil'
import type { SandboxWorld } from './world'
import type { Project } from './project'
import type { EarthTool } from './ground'
export const terrainPanel=`<fieldset id="earthEditor"><label>Superficie<select id="groundKind"><option value="compact">Terra compatta</option><option value="sand">Sabbia asciutta</option><option value="rock">Roccia</option></select></label>
  <label>Operazione<select id="earthTool"><option value="dig">Scavo</option><option value="fill">Riporto</option><option value="level">Livellamento</option></select></label>
  <div class="axes"><label>X · m<input type="number" step="any" id="earthX" value="0"></label><label>Z · m<input type="number" step="any" id="earthZ" value="0"></label></div>
  <button id="earthPick">Indica sul terreno</button><div class="axes"><label>Raggio · m<input id="radius" type="number" value="0.75" step=".25"></label>
  <label>Profondità · m<input type="number" id="depth" value="0.15" step=".05"></label></div><button id="earthApply">Applica al terreno</button></fieldset><output id="earthStock"></output>`
export function terrainTools(ui:HTMLElement,w:SandboxWorld,project:Project,feedback:(s:string)=>void,changed:()=>void) {
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const input=(id:string)=>el<HTMLInputElement>(id)
  const kind=el<HTMLSelectElement>('groundKind')
  let picking=false
  function refresh() {
    kind.value=w.grid.kind
    const x=input('earthX').valueAsNumber,z=input('earthZ').valueAsNumber
    const h=Number.isFinite(x+z)?w.grid.surface(x,z).toFixed(3):'—'
    el('earthStock').textContent='Deposito '+w.earth.stock.toFixed(2)+' kg · quota '+h+' m'
  }
  kind.onchange=()=>{
    w.earth.preset(kind.value as GroundKind);w.flushGround();project.ground=w.earth.snapshot()
    changed();refresh();feedback('Superficie aggiornata.')
  }
  el('earthPick').onclick=()=>{picking=true;feedback('Tocca il centro della zona sul terreno.')}
  el('earthApply').onclick=()=>{
    try{
      const moved=w.earthwork(el<HTMLSelectElement>('earthTool').value as EarthTool,input('earthX').valueAsNumber,
        input('earthZ').valueAsNumber,input('radius').valueAsNumber,input('depth').valueAsNumber)
      project.ground=w.earth.snapshot();changed();refresh();feedback('Terra trasferita: '+moved.toFixed(2)+' kg.')
    }catch(e){feedback((e as Error).message)}
  }
  input('earthX').oninput=input('earthZ').oninput=refresh
  return {refresh,mode(edit:boolean){el<HTMLFieldSetElement>('earthEditor').disabled=!edit;refresh()},
    cancel:()=>{picking=false},pick(x:number,z:number,onSoil:boolean){
      if(!picking)return false
      if(!onSoil){feedback('Scegli una superficie del terreno.');return true}
      input('earthX').value=x.toFixed(3);input('earthZ').value=z.toFixed(3);picking=false;refresh()
      feedback('Centro scelto. Conferma con Applica al terreno.');return true
    }}
}
