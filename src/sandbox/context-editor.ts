import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Link,Part } from './project'
import type { SandboxWorld } from './world'
import type { TransformTool } from './transform-gesture'
import type { Triple } from '../science/solids'

const names={move:'Sposta',turn:'Ruota',size:'Dimensioni',link:'Collega'}
type Tool=keyof typeof names
export const contextPanel=`<div id="sizeFrame" hidden aria-label="Maniglie di ridimensionamento">
  ${['alto a sinistra','alto a destra','basso a sinistra','basso a destra'].map((name,i)=>
    `<span data-corner="${i}" title="Ridimensiona da ${name}"></span>`).join('')}</div>
  <section id="pieceTools" hidden aria-label="Modifica pezzo selezionato">
  <div class="context-actions">${Object.entries(names).map(([id,name])=>`<button data-piece="${id}" aria-pressed="false">${name}</button>`).join('')}
    <button id="copyPiece">Duplica</button><button id="removePiece">Elimina</button></div>
  <div id="pieceForm" hidden>
    <div id="gestureAxes" role="group" aria-label="Direzione del gesto"></div>
    <label id="pieceType">Collegamento<select id="pieceKind"><option value="rigid">Unione rigida</option><option value="hinge">Cerniera</option><option value="rope">Corda</option></select></label>
    <label id="pieceAxisLabel">Asse locale<select id="pieceAxis"><option>X</option><option selected>Y</option><option>Z</option></select></label>
    <small id="pieceHint"></small>
  </div></section>`

export function pieceEditor(ui:HTMLElement,scene:Scene,world:SandboxWorld,current:()=>Part|undefined,
  changed:()=>void) {
  const byId=<T extends HTMLElement=HTMLElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const box=byId('pieceTools'),form=byId('pieceForm'),axes=byId('gestureAxes'),frame=byId('sizeFrame')
  const kind=byId<HTMLSelectElement>('pieceKind'),jointAxis=byId<HTMLSelectElement>('pieceAxis')
  let tool:Tool|undefined,axis:number|null=null,visible=false
  const transform=():TransformTool|undefined=>tool&&tool!=='link'?{mode:tool,axis}:undefined
  function instructions(){
    byId('pieceAxisLabel').hidden=tool!=='link'||kind.value!=='hinge'
    let hint=''
    if(tool==='link')hint=kind.value==='rope'?'Tocca il secondo pezzo per legare le superfici.':'Tocca una faccia del secondo pezzo per accostare e collegare il primo.'
    else if(axis!==null)hint='Trascina a destra o in alto per aumentare, nel verso opposto per ridurre.'
    else if(tool==='size')hint='Pizzica con due dita o trascina un angolo. Scegli un asse per una sola dimensione.'
    else if(tool==='turn')hint='Trascina per ruotare. Torci due dita per girare rispetto alla vista.'
    else if(tool==='move')hint='Trascina per spostare e sollevare. Scorri con due dita per la profondità.'
    byId('pieceHint').textContent=hint
    for(const b of axes.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===String(axis)))
  }
  function show(next?:Tool){
    tool=next;axis=null;changed();form.hidden=!tool;frame.hidden=tool!=='size'
    for(const b of box.querySelectorAll<HTMLButtonElement>('[data-piece]'))b.setAttribute('aria-pressed',String(b.dataset.piece===tool))
    byId('pieceType').hidden=tool!=='link';axes.hidden=!transform()
    const part=current()
    if(!tool||!part)return
    const labels=tool==='size'&&part.shape!=='box'?(part.shape==='sphere'?[]:['Diametro',part.shape==='disc'?'Spessore':'Altezza']):['X','Y','Z']
    axes.replaceChildren(...[tool==='size'?'Uniforme':'Libero',...labels].map((name,i)=>{
      const b=document.createElement('button');b.textContent=name;b.value=String(i?i-1:null)
      b.onclick=()=>{axis=i?i-1:null;changed();instructions()}
      return b
    }))
    instructions();position()
  }
  kind.onchange=instructions
  for(const b of box.querySelectorAll<HTMLButtonElement>('[data-piece]'))b.onclick=()=>{
    const choice=b.dataset.piece as Tool
    show(tool===choice?undefined:choice)
  }
  function position(){
    const part=current(),mesh=part&&world.parts.get(part.id)?.mesh
    box.hidden=!visible||!mesh;frame.hidden=box.hidden||tool!=='size'
    if(box.hidden||!mesh)return
    const camera=scene.activeCamera!,engine=scene.getEngine(),rect=ui.getBoundingClientRect()
    const w=engine.getRenderWidth(),h=engine.getRenderHeight(),viewport=camera.viewport.toGlobal(w,h)
    const project=(point:Vector3)=>Vector3.Project(point,Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport)
    const center=project(mesh.position)
    if(center.z<0||center.z>1){box.hidden=frame.hidden=true;return}
    const x=center.x*rect.width/w,y=center.y*rect.height/h
    let upper=y-35,lower=y+35
    if(!frame.hidden){
      mesh.computeWorldMatrix(true)
      const points=mesh.getBoundingInfo().boundingBox.vectorsWorld.map(project)
      const xs=points.map(p=>p.x*rect.width/w),ys=points.map(p=>p.y*rect.height/h)
      const left=Math.min(x-22,...xs)-4,right=Math.max(x+22,...xs)+4
      upper=Math.min(y-22,...ys)-4;lower=Math.max(y+22,...ys)+4
      Object.assign(frame.style,{left:left+'px',top:upper+'px',width:right-left+'px',height:lower-upper+'px'})
      upper-=17;lower+=17
    }
    const aside=ui.querySelector('aside')!,mobile=matchMedia('(max-width:680px)').matches
    const left=aside.hidden||mobile?6:aside.getBoundingClientRect().right+6
    const top=ui.querySelector('header')!.getBoundingClientRect().bottom+4
    const bottom=(mobile&&!aside.hidden?aside:ui.querySelector('footer')!).getBoundingClientRect().top-4
    // Keep the second part visible while the user picks a face on a phone.
    if(mobile&&tool==='link'&&aside.hidden){
      box.style.left=Math.max(6,(rect.width-box.offsetWidth)/2)+'px'
      box.style.top=Math.max(top,bottom-box.offsetHeight)+'px'
      return
    }
    box.style.left=Math.max(left,Math.min(x-box.offsetWidth/2,rect.width-box.offsetWidth-6))+'px'
    const above=upper-box.offsetHeight
    box.style.top=Math.max(top,Math.min(above>=top?above:lower,bottom-box.offsetHeight))+'px'
  }
  return {position,show,transform,setVisible(v:boolean){visible=v;if(!v)show();position()},
    link:()=>{if(tool!=='link')return
      const axis:Triple=[0,0,0];axis[jointAxis.selectedIndex]=1;return {kind:kind.value as Link['kind'],axis}}}
}
