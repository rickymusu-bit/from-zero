import '@babylonjs/core/Culling/ray'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SimulationClock } from '../physics/clock'
import type { Runtime } from '../physics/runtime'
import { shapes, solids } from '../science/solids'
import type { Triple } from '../science/solids'
import { appearance } from '../world/appearance'
import { yardView } from '../world/view'
import { SandboxWorld } from './world'
import { blankProject, properties, validatePart } from './project'
import type { Part, Project } from './project'
import { meshFor } from './solid-body'
import { anchorAt, Measurements, Stopwatch } from './measures'
import type { Anchor } from './measures'
import { terrainPanel, terrainTools } from './terrain-panel'
import { linkPanel, linkTools } from './links'
import { forcePanel,projectPanel } from './workbench'
import { handles } from './handles'
import { forceTools } from './force'
import { projectTools } from './project-tools'
import { decodeProject } from './persistence'
import { tuple } from './structure'
import { panel } from './panel'
import './sandbox.css'

export function play(runtime:Runtime,canvas:HTMLCanvasElement,ui:HTMLElement) {
  const {scene}=runtime
  const view=yardView(scene,canvas), art=appearance(scene)
  const iron=new StandardMaterial('Ferro',scene)
  iron.diffuseColor=Color3.FromHexString('#677985')
  const ghostMaterial=new StandardMaterial('Anteprima',scene)
  ghostMaterial.diffuseColor=Color3.FromHexString('#ffd08a')
  ghostMaterial.alpha=.48
  const world=new SandboxWorld(scene,art.soil,{...art,iron})
  const project=blankProject(), measures=new Measurements(), watch=new Stopwatch()
  let clock=new SimulationClock(), editing=true, selected='', placing=false
  let needed=2
  let ghost:Mesh|undefined, measuring=false, anchors:Anchor[]=[]
  canvas.setAttribute('aria-label','Vista 3D della sandbox')
  ui.className='sandbox'
  ui.innerHTML=panel
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const select=(id:string)=>el<HTMLSelectElement>(id)
  const input=(id:string)=>el<HTMLInputElement>(id)
  const feedback=(message:string)=>{el('feedback').textContent=message}
  const triple=(prefix:string):Triple=>[0,1,2].map(i=>input(prefix+i).valueAsNumber) as Triple
  const fill=(prefix:string,values:Triple)=>values.forEach((v,i)=>{input(prefix+i).value=String(v)})
  el('project').innerHTML=projectPanel
  el('force').innerHTML=forcePanel
  const loads=forceTools(ui,world,project,feedback)
  const files=projectTools(ui,world,project,()=>selected,install,adopt,feedback)
  const gizmos=handles(scene,mesh=>{
    fill('pos',tuple(mesh.position));fill('rot',tuple(mesh.rotationQuaternion!.toEulerAngles().scale(180/Math.PI)))
  })
  el('earth').innerHTML=terrainPanel
  const terrain=terrainTools(ui,world,project,feedback,files.record)
  el('links').innerHTML=linkPanel
  const rig=linkTools(ui,world,project,feedback,files.record)
  const connected=(id:string)=>project.links?.some(l=>l.a.part===id||l.b.part===id)
  const current=()=>project.parts.find(p=>p.id===selected)
  const clearGhost=()=>{gizmos.attach(undefined,'none',0);ghost?.dispose(); ghost=undefined; placing=false}
  function draft():Part {
    const shape=select('shape').value as Part['shape'], size=triple('size')
    if(shape!=='box') size[2]=size[0]
    if(shape==='sphere') size[1]=size[0]
    const snap=Number(select('snap').value)
    const angles=triple('rot').map(a=>snap?Math.round(a/snap)*snap:a) as Triple
    return {id:selected||'anteprima',shape,material:select('material').value as Part['material'],size,position:triple('pos'),angles}
  }
  function preview() {
    clearGhost()
    const p=draft()
    validatePart(p,project.parts)
    ghost=meshFor(scene,p)
    ghost.isPickable=false
    ghost.material=ghostMaterial
    gizmos.attach(ghost,select('gizmo').value,Number(select('snap').value))
    placing=true
    feedback('Tocca una superficie per accostare il pezzo, poi conferma.')
  }
  function fields() {
    const p=draft(), labels=p.shape==='box'?['X','Y','Z']:['Diametro',p.shape==='disc'?'Spessore':'Altezza','']
    Array.from(el('sizes').children).forEach((label,i)=>{
      label.firstChild!.textContent=labels[i]
      ;(label as HTMLElement).hidden=p.shape!=='box'&&(i===2||i===1&&p.shape==='sphere')
    })
    el('mass').textContent=Number.isFinite(properties(p).mass)?properties(p).mass.toLocaleString('it-IT',{maximumFractionDigits:3})+' kg':'Dimensioni incomplete'
  }
  function choose(id:string) {
    selected=id
    select('selection').value=id
    clearGhost()
    const p=current()
    if(p) {
      select('shape').value=p.shape; select('material').value=p.material
      fill('size',p.size); fill('pos',p.position); fill('rot',p.angles)
    }
    el('put').textContent=p?'Applica':'Posa'
    el('focus').disabled=el('duplicate').disabled=el('delete').disabled=!p
    fields()
  }
  function list() {
    select('selection').replaceChildren(new Option('Nuovo pezzo',''),...project.parts.map((p,i)=>
      new Option(`${i+1} · ${shapes[p.shape]} · ${solids[p.material].label}`,p.id)))
    select('selection').value=selected
    rig.list();rig.draw();loads.list();files.prune()
  }
  function controls() {
    el('mode').textContent=editing?'Costruzione':clock.running?'Simulazione':'Pausa'
    el('run').textContent=clock.running?'Pausa':editing?'Simula':'Riprendi'
    el('step').disabled=clock.running
    el<HTMLFieldSetElement>('editor').disabled=!editing
    select('air').disabled=!editing
    files.mode(editing);loads.mode(editing);terrain.mode(editing);rig.mode(editing);el('build').hidden=editing
    select('air').value=project.air?'air':'vacuum'
  }
  function readings() {
    rig.draw()
    loads.stats();terrain.refresh();measures.update(world)
    const box=el('readings')
    if(box.childElementCount!==measures.items.length) {
      box.replaceChildren(...measures.items.map((_,i)=>{
        const row=document.createElement('div'), label=document.createElement('output'), button=document.createElement('button')
        button.textContent='Rimuovi'; button.ariaLabel='Rimuovi misura '+(i+1)
        button.onclick=()=>{measures.remove(i); readings()}
        row.append(label,button); return row
      }))
    }
    measures.readings.forEach((value,i)=>{box.children[i].firstChild!.textContent=value})
    el('watch').textContent=watch.time.toFixed(3)+' s'
    el('watchToggle').textContent=watch.running?'Ferma cronometro':watch.time?'Riprendi cronometro':'Avvia cronometro'
    ui.querySelector('time')!.textContent=(clock.ticks*clock.dt).toFixed(3)+' s'
  }
  const action=(id:string,fn:()=>void)=>{el(id).onclick=()=>{try{fn()}catch(e){feedback((e as Error).message)}}}
  function addAnchor(a:Anchor) {
    anchors.push(a)
    if(anchors.length===needed) {
      measures.items.push({anchors}); anchors=[]; measuring=false
      feedback('Misura aggiunta.'); readings()
    } else feedback(anchors.length===1?'Scegli il secondo punto.':'Scegli il terzo punto.')
  }
  action('angle',()=>{clearGhost();needed=3;measuring=true;anchors=[];feedback('Scegli tre punti. Il secondo è il vertice.')})
  action('meter',()=>{needed=2;clearGhost();measuring=true;anchors=[];feedback('Scegli il primo punto nella vista 3D o inserisci le coordinate.')})
  action('point',()=>{
    const point=triple('point')
    if(!point.every(Number.isFinite)) throw Error('Coordinate non valide.')
    measuring=true;addAnchor({point})
  })
  action('watchToggle',()=>{watch.running=!watch.running;readings()})
  action('watchReset',()=>{watch.reset();readings()})
  action('home',view.home)
  action('focus',()=>{const s=world.parts.get(selected);if(s) view.camera.setTarget(s.mesh.position.clone())})
  action('tools',()=>{
    const aside=ui.querySelector('aside')!
    aside.hidden=!aside.hidden
    el('tools').setAttribute('aria-expanded',String(!aside.hidden))
  })
  for(const tab of ui.querySelectorAll<HTMLButtonElement>('[data-tab]')) tab.onclick=()=>{
    for(const section of ui.querySelectorAll('aside > section')) (section as HTMLElement).hidden=section.id!==tab.dataset.tab
    for(const other of ui.querySelectorAll<HTMLButtonElement>('[data-tab]'))other.setAttribute('aria-pressed',String(other===tab))
    loads.cancel();terrain.cancel();rig.cancel();measuring=false;anchors=[];clearGhost();feedback('')
  }
  select('selection').onchange=()=>choose(select('selection').value)
  select('air').onchange=()=>{project.air=world.air=select('air').value==='air';files.record()}
  el('editor').oninput=e=>{
    if(e.target===select('shape') && select('shape').value==='disc') fill('size',[1,.12,1])
    fields()
    if(placing||e.target===select('gizmo')) { try {preview()} catch(e){feedback((e as Error).message)} }
  }
  action('preview',preview)
  action('put',()=>{
    const p=draft()
    if(connected(selected)) throw Error('Scollega il pezzo prima di modificarlo.')
    if(!selected) p.id=crypto.randomUUID()
    world.put(p)
    const i=project.parts.findIndex(other=>other.id===p.id)
    if(i<0) project.parts.push(p); else project.parts[i]=p
    list();choose(p.id);files.record();readings();feedback('Pezzo confermato.')
  })
  action('duplicate',()=>{const p=current()!;choose('');fill('pos',[p.position[0]+p.size[0]+.01,p.position[1],p.position[2]]);preview()})
  action('delete',()=>{
    if(connected(selected)) throw Error('Scollega il pezzo prima di eliminarlo.')
    world.remove(selected);project.parts.splice(project.parts.findIndex(p=>p.id===selected),1)
    list();choose('');files.record();readings();feedback('Pezzo eliminato.')
  })
  const pick=scene.onPointerObservable.add(info=>{
    const hit=info.pickInfo,point=hit?.pickedPoint
    if(!point) return
    const id=hit.pickedMesh?.metadata?.part as string|undefined
    const raw=anchorAt(world,point,id)
    const anchor=raw.part?{...world.projectAnchor({part:raw.part,point:raw.point}),surface:true}:raw
    if(loads.pick(anchor))return
    if(terrain.pick(point.x,point.z,!id))return
    if(rig.pick(anchor))return
    if(measuring) {addAnchor(anchor);return}
    if(placing && ghost && editing) {
      const normal=hit.getNormal(true)??Vector3.Up()
      // Support distance from the centre along the contacted surface normal.
      const local=normal.applyRotationQuaternion(ghost.rotationQuaternion!.conjugate()),p=draft()
      const [x,y,z]=p.size
      const extent=p.shape==='sphere'?x/2:p.shape==='box'?(Math.abs(local.x)*x+Math.abs(local.y)*y+Math.abs(local.z)*z)/2:
        (Math.abs(local.y)*y+Math.hypot(local.x,local.z)*x)/2
      const center=point.add(normal.scale(extent+.001))
      fill('pos',center.asArray() as Triple)
      try {preview()} catch(e){feedback((e as Error).message)}
    } else if(anchor.part) choose(anchor.part)
  },PointerEventTypes.POINTERTAP)
  const tick=()=>{loads.apply(clock.dt);world.step(clock.dt);watch.tick(clock.dt)}
  const start=()=>{editing=false;clearGhost()}
  action('run',()=>{start();clock.running=!clock.running;controls()})
  action('step',()=>{start();clock.step(tick);controls();readings()})
  function install(next:Project) {
    world.restore(next)
    // Keep the object referenced by the tools, including removal of absent optional fields.
    project.parts=next.parts;project.air=next.air;project.ground=next.ground
    project.links=next.links??[];project.hz=next.hz
    world.links=project.links
    clock=new SimulationClock(1/(project.hz??60))
    scene.getPhysicsEngine()!.setTimeStep(clock.dt)
    watch.reset();loads.stop();editing=true
    anchors=[];measuring=false;needed=2;list()
    choose(project.parts.some(p=>p.id===selected)?selected:'');controls();readings()
  }
  function reset(){install(project);feedback('Configurazione iniziale ripristinata.')}
  function adopt(){
    const next=decodeProject(JSON.stringify(world.snapshot(project)))
    for(const m of measures.items) for(const a of m.anchors) {
      if(!a.part||!world.beams.get(a.part)?.broken)continue
      const bound=world.bind({part:a.part,point:a.point})!
      a.part=bound.solid.p.id;a.point=tuple(bound.local)
    }
    install(next);files.record();feedback('Stato adottato. La nuova prova parte da fermo.')
  }
  const dialog=el<HTMLDialogElement>('returnEditor')
  action('build',()=>{clock.running=false;controls();dialog.showModal()})
  action('original',()=>{dialog.close();reset()})
  action('useCurrent',()=>{dialog.close();adopt()})
  action('cancelReturn',()=>dialog.close())
  action('reset',reset)
  ui.querySelector('[data-tab="objects"]')?.setAttribute('aria-pressed','true')
  list();choose('');controls();readings()
  runtime.run(elapsed=>{clock.advance(elapsed,1,tick);if(clock.running) readings()})
  return ()=>{scene.onPointerObservable.remove(pick);clearGhost();gizmos.dispose();world.dispose();ui.replaceChildren();runtime.dispose()}
}
