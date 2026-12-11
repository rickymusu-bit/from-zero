import { Matrix,Quaternion,Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Part,Link } from './project'
import { keepFooting } from './surface-snap'
import { axisFields } from './panel'
import { tuple } from './structure'
import type { SandboxWorld } from './world'
import type { Triple } from '../science/solids'

const names={size:'Dimensioni',move:'Sposta',turn:'Ruota',link:'Collega'}
type Tool=keyof typeof names
export const contextPanel=`<section id="pieceTools" hidden aria-label="Modifica pezzo selezionato">
  <div class="context-actions">${Object.entries(names).map(([id,name])=>`<button data-piece="${id}" aria-pressed="false">${name}</button>`).join('')}</div>
  <div id="pieceForm" hidden>
    <div id="pieceSizes" class="axes">${axisFields('pieceSize',[1,1,1])}</div>
    <label id="pieceType">Collegamento<select id="pieceKind"><option value="rigid">Unione rigida</option><option value="hinge">Cerniera</option><option value="rope">Corda</option></select></label>
    <div class="pair"><label id="pieceAxisLabel">Asse<select id="pieceAxis"><option>X</option><option>Y</option><option>Z</option></select></label>
    <label id="pieceValueLabel"><span></span><input id="pieceValue" type="number" step="any"></label></div>
    <small id="pieceHint" hidden></small><button id="pieceApply" class="play">Conferma</button>
  </div></section>`

export function pieceEditor(ui:HTMLElement,scene:Scene,world:SandboxWorld,current:()=>Part|undefined,
  save:(p:Part)=>void, message:(text:string)=>void) {
  const byId=<T extends HTMLElement=HTMLElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const box=byId('pieceTools'), form=byId('pieceForm'), apply=byId<HTMLButtonElement>('pieceApply')
  const kind=byId<HTMLSelectElement>('pieceKind'),axis=byId<HTMLSelectElement>('pieceAxis')
  const value=byId<HTMLInputElement>('pieceValue'),labels=Array.from(byId('pieceSizes').children) as HTMLLabelElement[]
  let tool:Tool|undefined,dirty=false,visible=false
  const index=()=>axis.selectedIndex
  const axisVector=()=>{const v:Triple=[0,0,0];v[index()]=1;return v}
  function details(){
    byId('pieceAxisLabel').hidden=tool==='size'||tool==='link'&&kind.value!=='hinge'
    byId('pieceHint').textContent=kind.value==='rope'?'Tocca il secondo pezzo per legare le due superfici rivolte una verso l’altra.':'Tocca una faccia del secondo pezzo per accostare e collegare il primo.'
  }
  function show(next?:Tool){
    tool=next;dirty=false
    form.hidden=!tool
    for(const b of box.querySelectorAll<HTMLButtonElement>('[data-piece]'))b.setAttribute('aria-pressed',String(b.dataset.piece===tool))
    const part=current()
    if(!tool||!part)return
    byId('pieceSizes').hidden=tool!=='size';byId('pieceType').hidden=byId('pieceHint').hidden=tool!=='link'
    byId('pieceValueLabel').hidden=tool!=='move'&&tool!=='turn'
    apply.hidden=tool==='link'
    axis.selectedIndex=tool==='link'?1:0
    byId('pieceValueLabel').firstElementChild!.textContent=tool==='move'?'Distanza · m':'Angolo · °'
    value.value=tool==='turn'?'15':'0.25'
    const captions=part.shape==='box'?['X · m','Y · m','Z · m']:['Diametro · m',part.shape==='disc'?'Spessore · m':'Altezza · m','']
    labels.forEach((label,i)=>{
      label.firstChild!.textContent=captions[i]
      label.hidden=part.shape!=='box'&&(i===2||i===1&&part.shape==='sphere')
      label.querySelector('input')!.value=String(part.size[i])
    })
    details()
  }
  function commit() {
    const p=current()
    if(!p||!tool||tool==='link')return
    const next=structuredClone(p)
    if(tool==='size'){
      next.size=labels.map(l=>l.querySelector('input')!.valueAsNumber) as Triple
      if(p.shape!=='box')next.size[2]=next.size[0]
      if(p.shape==='sphere')next.size[1]=next.size[0]
    }else if(tool==='move'){
      next.position[index()]+=value.valueAsNumber
    }else{
      const increment=Quaternion.RotationAxis(Vector3.FromArray(axisVector()),value.valueAsNumber*Math.PI/180)
      const rotation=Quaternion.FromEulerVector(Vector3.FromArray(p.angles).scale(Math.PI/180))
      next.angles=tuple(increment.multiply(rotation).toEulerAngles().scale(180/Math.PI))
    }
    save(tool==='move'?next:keepFooting(world,p,next))
    show()
  }
  form.oninput=()=>{dirty=true}
  kind.onchange=details
  for(const b of box.querySelectorAll<HTMLButtonElement>('[data-piece]'))b.onclick=()=>{
    const choice=b.dataset.piece as Tool
    show(tool===choice?undefined:choice)
  }
  apply.onclick=()=>{try{commit()}catch(e){message((e as Error).message)}}
  // Keep the controls next to the object and within the portion of the view
  // left free by the inspector, including when a phone keyboard is visible.
  function position(){
    const part=current()
    box.hidden=!visible||!part
    if(box.hidden||!part)return
    const camera=scene.activeCamera!,engine=scene.getEngine(),rect=ui.getBoundingClientRect()
    const projected=Vector3.Project(world.parts.get(part.id)?.mesh.position??Vector3.FromArray(part.position),Matrix.Identity(),scene.getTransformMatrix(),
      camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight()))
    if(projected.z<0||projected.z>1){box.hidden=true;return}
    const x=projected.x*rect.width/engine.getRenderWidth(),y=projected.y*rect.height/engine.getRenderHeight()
    const aside=ui.querySelector('aside')!,mobile=matchMedia('(max-width:680px)').matches
    const left=aside.hidden||mobile?6:aside.getBoundingClientRect().right+6
    const top=ui.querySelector('header')!.getBoundingClientRect().bottom+4
    const bottom=(mobile&&!aside.hidden?aside:ui.querySelector('footer')!).getBoundingClientRect().top-4
    box.style.left=Math.max(left,Math.min(x-box.offsetWidth/2,rect.width-box.offsetWidth-6))+'px'
    const above=y-35-box.offsetHeight
    box.style.top=Math.max(top,Math.min(above>=top?above:y+35,bottom-box.offsetHeight))+'px'
  }
  return {position,show,setVisible(v:boolean){visible=v;if(!v)show();position()},
    flush(){if(dirty)commit()},link:()=>tool==='link'?{kind:kind.value as Link['kind'],axis:axisVector()}:undefined}
}
