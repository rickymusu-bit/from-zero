import '@babylonjs/core/Culling/ray'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import '@babylonjs/core/Rendering/outlineRenderer'
import { Matrix,Quaternion,Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import type { PickingInfo } from '@babylonjs/core/Collisions/pickingInfo'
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
import { linkPanel, linkTools } from './links'
import { forcePanel,projectPanel } from './workbench'
import { handles } from './handles'
import { forceTools } from './force'
import { projectTools } from './project-tools'
import { decodeProject } from './persistence'
import { tuple } from './structure'
import { timberFinish } from './timber'
import { objectGestures } from './direct'
import { transformGestures } from './transform-gesture'
import type { TransformMode } from './transform-gesture'
import { contextOverlay,pieceEditor } from './context-editor'
import { seated,joinAt,lowestOffset } from './surface-snap'
import { panel } from './panel'
import { BUILD_RADIUS } from './ideal-ground'
import './sandbox.css'

export function play(runtime:Runtime,canvas:HTMLCanvasElement,ui:HTMLElement) {
  const {scene}=runtime
  canvas.classList.add('sandbox-world')
  runtime.engine.resize()
  const view=yardView(scene,canvas), art=appearance(scene,'#fffaf3')
  const iron=new StandardMaterial('Ferro',scene)
  iron.diffuseColor=Color3.FromHexString('#677985')
  timberFinish(art.wood)
  const finishes={...art,iron}
  const world=new SandboxWorld(scene,art.soil,finishes,true)
  const shadowMap=view.shadows.getShadowMap()!
  shadowMap.renderListPredicate=mesh=>mesh.isVisible&&Boolean(mesh.metadata?.part)
  const camera=view.camera
  camera.angularSensibilityX=camera.angularSensibilityY=2200
  camera.panningSensibility=230
  camera.panningInertia=.55
  camera.inertia=.65
  camera.pinchDeltaPercentage=.004
  camera.wheelDeltaPercentage=.006
  camera.lowerTargetYLimit=0
  camera.lowerBetaLimit=.2
  camera.lowerAlphaLimit=-1.32-Math.PI
  camera.upperAlphaLimit=-1.32+Math.PI
  camera.upperRadiusLimit=90
  camera.maxZ=1800
  camera.onAfterCheckInputsObservable.add(()=>{
    camera.target.x=Math.max(-BUILD_RADIUS,Math.min(BUILD_RADIUS,camera.target.x))
    camera.target.y=Math.min(60,camera.target.y)
    camera.target.z=Math.max(-BUILD_RADIUS,Math.min(BUILD_RADIUS,camera.target.z))
  })
  function home(){
    view.home();view.camera.beta=1.32
    view.camera.radius=Math.min(25,Math.max(17,15*canvas.clientHeight/canvas.clientWidth))
  }
  home()
  const project=blankProject(), measures=new Measurements(), watch=new Stopwatch()
  let clock=new SimulationClock(), editing=true, selected='', placing=false
  let activeTab='objects',dirty=false
  let highlighted:Mesh|undefined, concealed:Mesh|undefined
  let needed=2
  let ghost:Mesh|undefined, measuring=false, anchors:Anchor[]=[]
  canvas.setAttribute('aria-label','Vista 3D della sandbox')
  ui.className='sandbox'
  ui.innerHTML=panel+contextOverlay+'<output id="viewFeedback" hidden></output>'
  const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>ui.querySelector<T>('#'+id)!
  const select=(id:string)=>el<HTMLSelectElement>(id)
  const input=(id:string)=>el<HTMLInputElement>(id)
  const feedback=(message:string)=>{
    el('feedback').textContent=message
    const toast=el('viewFeedback')
    toast.textContent=message;toast.hidden=!message||!ui.querySelector('aside')!.hidden
  }
  const problem=(message:string)=>{feedback(message);el('viewFeedback').hidden=false}
  const atmosphere=()=>{scene.clearColor=Color4.FromHexString(project.air?'#9bc8e3ff':'#101626ff')}
  const triple=(prefix:string):Triple=>[0,1,2].map(i=>input(prefix+i).valueAsNumber) as Triple
  const fill=(prefix:string,values:Triple)=>values.forEach((v,i)=>{input(prefix+i).value=String(v)})
  el('project').innerHTML=projectPanel
  el('force').innerHTML=forcePanel
  const loads=forceTools(ui,world,project,feedback)
  const files=projectTools(ui,world,project,()=>selected,install,adopt,feedback)
  const gizmos=handles(scene,mesh=>{
    fill('pos',tuple(mesh.position));fill('rot',tuple(mesh.rotationQuaternion!.toEulerAngles().scale(180/Math.PI)))
  })
  el('links').innerHTML=linkPanel
  const rig=linkTools(ui,world,project,feedback,files.record)
  const connected=(id:string)=>project.links?.some(l=>l.a.part===id||l.b.part===id)
  const current=()=>project.parts.find(p=>p.id===selected)
  let manualLock=false,cameraLocked=false,reopenInspector=false,contextActive=false
  const inspector=ui.querySelector('aside')!
  function showInspector(open:boolean){
    inspector.hidden=!open;el('tools').setAttribute('aria-expanded',String(open))
    el('viewFeedback').hidden=true
  }
  const context=pieceEditor(ui,canvas,scene,world,current,()=>{
    transforms.cancel();gestures.cancel()
    const active=!!(context.transform()||context.link())
    if(active&&!contextActive&&!inspector.hidden&&matchMedia('(max-width:680px)').matches){
      showInspector(false);reopenInspector=true
    }else if(!active&&reopenInspector){
      showInspector(true);reopenInspector=false
    }
    contextActive=active;syncCamera()
  })
  function syncCamera(){
    const locked=manualLock||!!context.transform()
    if(locked!==cameraLocked){
      const camera=view.camera
      camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0
      camera.inertialPanningX=camera.inertialPanningY=0
      if(locked)camera.detachControl()
      else camera.attachControl(canvas,true)
      cameraLocked=locked
    }
    el('viewLock').setAttribute('aria-pressed',String(locked))
    const label=locked?'Sblocca vista':'Blocca vista'
    el('viewLock').querySelector('span')!.textContent=label
    el('viewLock').setAttribute('aria-label',label);el('viewLock').title=label
  }
  const clearGhost=()=>{
    gizmos.attach(undefined,'none',0);ghost?.dispose();ghost=undefined;placing=false
    if(concealed){concealed.isVisible=true;concealed=undefined}
  }
  function mark(mesh:Mesh){
    mesh.outlineColor=Color3.FromHexString('#f0b968');mesh.outlineWidth=.017;mesh.renderOutline=true
  }
  function draft():Part {
    const shape=select('shape').value as Part['shape'], size=triple('size')
    if(shape!=='box') size[2]=size[0]
    if(shape==='sphere') size[1]=size[0]
    const snap=Number(select('snap').value)
    const angles=triple('rot').map(a=>snap?Math.round(a/snap)*snap:a) as Triple
    return {id:selected||'anteprima',shape,material:select('material').value as Part['material'],size,position:triple('pos'),angles}
  }
  function preview() {
    context.show();clearGhost()
    const p=draft()
    validatePart(p,project.parts)
    ghost=meshFor(scene,p)
    ghost.isPickable=false
    ghost.material=finishes[p.material];mark(ghost)
    concealed=world.parts.get(selected)?.mesh
    if(concealed)concealed.isVisible=false
    gizmos.attach(ghost,select('gizmo').value,Number(select('snap').value))
    placing=true;context.setVisible(false)
    feedback('Tocca una superficie per confermare la posa.')
  }
  function fields() {
    const p=draft(), labels=p.shape==='box'?['X','Y','Z']:['Diametro',p.shape==='disc'?'Spessore':'Altezza','']
    Array.from(el('sizes').children).forEach((label,i)=>{
      label.firstChild!.textContent=labels[i]
      ;(label as HTMLElement).hidden=p.shape!=='box'&&(i===2||i===1&&p.shape==='sphere')
    })
    el('mass').textContent=Number.isFinite(properties(p).mass)?properties(p).mass.toLocaleString('it-IT',{maximumFractionDigits:3})+' kg':'Dimensioni incomplete'
  }
  function choose(id:string,preserveTool=false) {
    transforms.cancel();gestures.cancel()
    if(highlighted){highlighted.renderOutline=false;highlighted=undefined}
    selected=id;dirty=false;if(!preserveTool)context.show()
    select('selection').value=id
    clearGhost()
    const p=current()
    if(p) {
      select('shape').value=p.shape; select('material').value=p.material
      fill('size',p.size); fill('pos',p.position); fill('rot',p.angles)
    }
    highlighted=world.parts.get(id)?.mesh
    if(highlighted&&editing)mark(highlighted)
    el('placeHint').textContent=p?'Trascina il pezzo o usa i suoi comandi.':'Tocca il terreno per posare il pezzo.'
    context.setVisible(editing&&activeTab==='objects')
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
    el<HTMLFieldSetElement>('editor').disabled=el<HTMLFieldSetElement>('geometry').disabled=!editing
    select('air').disabled=!editing
    files.mode(editing);loads.mode(editing);rig.mode(editing);el('build').hidden=editing
    select('air').value=project.air?'air':'vacuum';atmosphere()
    context.setVisible(editing&&activeTab==='objects')
    if(highlighted)highlighted.renderOutline=editing
    elevation()
  }
  function elevation(){
    const beam=world.beams.get(selected),s=world.parts.get(selected)
    const height=beam&&!beam.broken?(beam.parts[0].mesh.position.y+beam.parts[1].mesh.position.y)/2:s?.mesh.position.y
    el('titleInfo').textContent=!editing&&height!==undefined?'Quota centro · '+height.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' m':'From Zero'
  }
  function readings() {
    elevation();rig.draw()
    loads.stats();measures.update(world)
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
  const action=(id:string,fn:()=>void)=>{el(id).onclick=()=>{try{fn()}catch(e){problem((e as Error).message)}}}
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
  action('viewLock',()=>{
    manualLock=!cameraLocked
    if(context.transform())context.show()
    syncCamera()
  })
  action('home',()=>{transforms.cancel();home()})
  action('focus',()=>{
    const s=world.bind({part:selected,point:[0,0,0]})
    if(s)view.camera.setTarget(s.solid.mesh.position.clone())
  })
  action('tools',()=>{
    reopenInspector=false;showInspector(Boolean(inspector.hidden))
  })
  for(const tab of ui.querySelectorAll<HTMLButtonElement>('[data-tab]')) tab.onclick=()=>{
    activeTab=tab.dataset.tab!;context.setVisible(editing&&activeTab==='objects')
    for(const section of ui.querySelectorAll('aside > section')) (section as HTMLElement).hidden=section.id!==tab.dataset.tab
    for(const other of ui.querySelectorAll<HTMLButtonElement>('[data-tab]'))other.setAttribute('aria-pressed',String(other===tab))
    loads.cancel();rig.cancel();measuring=false;anchors=[];clearGhost();feedback('')
  }
  select('selection').onchange=()=>{choose(select('selection').value);elevation()}
  select('air').onchange=()=>{project.air=world.air=select('air').value==='air';atmosphere();files.record()}
  el('objects').oninput=e=>{
    const catalog=e.target===select('shape')||e.target===select('material')
    if(catalog)newPiece()
    if(!catalog&&e.target!==select('selection'))dirty=true
    fields()
    if(placing||e.target===select('gizmo')) { try {preview()} catch(e){feedback((e as Error).message)} }
  }
  action('preview',preview)
  function save(p:Part,preserveTool=false) {
    if(connected(p.id)) throw Error('Scollega il pezzo prima di modificarlo.')
    if(p.id==='anteprima')p.id=crypto.randomUUID()
    world.put(p)
    const i=project.parts.findIndex(other=>other.id===p.id)
    if(i<0) project.parts.push(p); else project.parts[i]=p
    list();choose(p.id,preserveTool);files.record();readings();feedback('Pezzo confermato.')
  }
  function applyDraft(){
    const next=draft(),old=current()
    const sameCenter=old&&next.position.every((v,i)=>v===old.position[i])
    const reshaped=old&&next.size.some((v,i)=>v!==old.size[i]||next.angles[i]!==old.angles[i])
    save(sameCenter&&reshaped&&world.onGround(old)?world.seatOnGround(next,next.position[0],next.position[2]):next)
  }
  action('put',applyDraft)
  function newPiece(){
    choose('');fill('size',select('shape').value==='disc'?[1,.12,1]:[1,1,1])
    fill('pos',[0,.5,0]);fill('rot',[0,0,0]);fields();feedback('Tocca il terreno per posare il nuovo pezzo.')
  }
  action('newPiece',newPiece)
  action('duplicate',()=>{const p=current()!;choose('');fill('pos',[p.position[0]+p.size[0]+.01,p.position[1],p.position[2]]);preview()})
  action('copyPiece',()=>{
    const source=current()
    if(!source)return
    transforms.cancel()
    const mesh=world.parts.get(source.id)!.mesh
    mesh.computeWorldMatrix(true)
    const extent=mesh.getBoundingInfo().boundingBox.extendSizeWorld
    const copy={...structuredClone(source),id:crypto.randomUUID()}
    const grounded=world.onGround(source)
    let failure:unknown
    for(const [axis,offset] of [[0,2*extent.x+.02],[0,-2*extent.x-.02],[2,2*extent.z+.02],[2,-2*extent.z-.02],[1,2*extent.y+.02]]){
      const position=[...source.position] as Triple;position[axis]+=offset
      try{
        const p={...copy,position}
        save(grounded&&axis!==1?world.seatOnGround(p,position[0],position[2]):p)
        feedback('Copia selezionata.');return
      }catch(e){failure=e}
    }
    throw failure
  })
  function deleteSelected(){
    if(!current())return
    transforms.cancel()
    if(connected(selected)) throw Error('Scollega il pezzo prima di eliminarlo.')
    world.remove(selected);project.parts.splice(project.parts.findIndex(p=>p.id===selected),1)
    list();choose('');files.record();readings();feedback('Pezzo eliminato.')
  }
  action('delete',deleteSelected);action('removePiece',deleteSelected)
  function objectTap(hit:PickingInfo|null) {
    const point=hit?.pickedPoint
    if(!hit||!point){if(!context.link())choose('');return}
    const id=hit.pickedMesh?.metadata?.part as string|undefined
    const normal=hit.getNormal(true)?.normalize()
    try{
      const link=context.link()
      if(link&&current()){
        if(!id||!normal)throw Error('Tocca una superficie del secondo pezzo.')
        joinAt(world,project,current()!,id,anchorAt(world,point,id).point,normal,link.kind,link.axis)
        list();choose(selected);files.record();readings();feedback('Collegamento aggiunto.');return
      }
      if(normal&&(placing||(!id&&!selected))){
        const p=draft()
        if(id)save({...p,position:seated(p,point,normal)})
        else save(world.seatOnGround(p,point.x,point.z))
      }else if(id)choose(id)
      else if(selected){choose('');feedback('Selezione rimossa.')}
    }catch(e){problem((e as Error).message)}

  }
  const pick=scene.onPointerObservable.add(info=>{
    if(info.event.button!==0)return
    const hit=info.pickInfo,point=hit?.pickedPoint
    if(!point||!hit)return
    if(editing&&activeTab==='objects'){
      if(placing)objectTap(hit)
      return
    }
    const id=hit.pickedMesh?.metadata?.part as string|undefined
    const raw=anchorAt(world,point,id)
    const anchor=raw.part?{...world.projectAnchor({part:raw.part,point:raw.point}),surface:true}:raw
    if(loads.pick(anchor)||rig.pick(anchor))return
    if(measuring){addAnchor(anchor);return}
    if(!editing&&activeTab==='objects'&&anchor.part){choose(anchor.part);elevation()}
  },PointerEventTypes.POINTERTAP)
  let grounded:boolean|undefined
  function displayTransform(original:Part,p:Part){
    const mesh=world.parts.get(original.id)?.mesh
    if(!mesh)return
    mesh.position.copyFromFloats(...p.position)
    mesh.rotationQuaternion=Quaternion.FromEulerVector(Vector3.FromArray(p.angles).scale(Math.PI/180))
    mesh.scaling.set(p.size[0]/original.size[0],p.size[1]/original.size[1],p.size[2]/original.size[2])
    mesh.computeWorldMatrix(true)
    fill('size',p.size);fill('rot',p.angles);fill('pos',p.position);fields()
  }
  function restoreTransform(original:Part){
    grounded=undefined
    if(selected===original.id)displayTransform(original,original)
  }
  function posed(original:Part,next:Part,mode:TransformMode,final:boolean){
    grounded??=world.onGround(original)
    if(mode==='move'){
      const [x,y,z]=next.position
      const floor=world.surfaceHeight(x,z)-lowestOffset(next)+.001
      const follow=grounded&&Math.abs(y-original.position[1])<.00001
      if(final&&(follow||y<=floor+.001))return world.seatOnGround(next,x,z)
      return {...next,position:[x,follow?floor:Math.max(y,floor),z] as Triple}
    }
    if(!grounded)return next
    if(final)return world.seatOnGround(next,next.position[0],next.position[2])
    const position=[...next.position] as Triple
    position[1]+=lowestOffset(original)-lowestOffset(next)
    return {...next,position}
  }
  const transforms=transformGestures(canvas,el('sizeFrame'),view.camera,{
    tool:()=>editing&&activeTab==='objects'&&!placing?context.transform():undefined,current,
    preview(original,next,mode){
      if(connected(original.id))return
      try{
        const candidate=posed(original,next,mode,false)
        validatePart(candidate,project.parts)
        displayTransform(original,candidate)
      }catch(e){problem((e as Error).message)}
    },
    finish(original,next,mode){
      try{
        displayTransform(original,original)
        save(posed(original,next,mode,true),true)
      }catch(e){
        choose(original.id,true);problem((e as Error).message)
      }finally{grounded=undefined}
    },
    restore:restoreTransform,
    tap(point){
      const rect=canvas.getBoundingClientRect()
      const ray=scene.createPickingRay(point.x-rect.left,point.y-rect.top,Matrix.Identity(),view.camera)
      const id=scene.pickWithRay(ray)?.pickedMesh?.metadata?.part
      if(id&&id!==selected)choose(id)
    },
  })
  let startFloor:number|undefined
  const gestures=objectGestures(scene,canvas,()=>editing&&activeTab==='objects'&&!placing&&!context.transform(),()=>!context.link(),objectTap,
    id=>{
      const p=project.parts.find(piece=>piece.id===id)
      if(!p)return
      startFloor=undefined
      if(id!==selected)choose(id)
      view.camera.inertialAlphaOffset=view.camera.inertialBetaOffset=view.camera.inertialPanningX=view.camera.inertialPanningY=0
      return p
    },(p,finished)=>{
      const mesh=world.parts.get(p.id)?.mesh
      if(!mesh)return
      if(connected(p.id)){if(finished)problem('Scollega il pezzo prima di spostarlo.');return}
      const old=current()!
      if(startFloor===undefined){
        startFloor=world.onGround(old)?world.surfaceHeight(old.position[0],old.position[2]):NaN
      }
      if(Number.isFinite(startFloor))
        p.position[1]+=world.surfaceHeight(p.position[0],p.position[2])-startFloor
      if(!finished){mesh.position.copyFromFloats(...p.position);return}
      // Restore the committed pose before collision validation and rollback.
      mesh.position.copyFromFloats(...old.position);mesh.computeWorldMatrix(true)
      try{
        save(Number.isFinite(startFloor)?world.seatOnGround(p,p.position[0],p.position[2]):p)
      }catch(e){choose(p.id);problem((e as Error).message)}
    },()=>{
      const p=current(),mesh=p&&world.parts.get(p.id)?.mesh
      if(mesh&&p)mesh.position.copyFromFloats(...p.position)
    })
  const tick=()=>{loads.apply(clock.dt);world.step(clock.dt);watch.tick(clock.dt)}
  const start=()=>{
    if(editing){
      transforms.cancel();gestures.cancel()
      if(placing||dirty)applyDraft()
    }
    editing=false;clearGhost()
  }
  action('run',()=>{start();clock.running=!clock.running;controls()})
  action('step',()=>{start();clock.step(tick);controls();readings()})
  function install(next:Project) {
    transforms.cancel();gestures.cancel()
    // Lift an imported assembly as a whole if an old excavation held parts below zero.
    const bottom=Math.min(0,...next.parts.map(p=>p.position[1]+lowestOffset(p)))
    const parts=bottom<-.002?next.parts.map(p=>({...p,position:[p.position[0],p.position[1]-bottom+.001,p.position[2]] as Triple})):next.parts
    world.restore({...next,parts})
    // Keep the object referenced by the tools, including removal of absent optional fields.
    project.parts=parts;project.air=next.air;delete project.ground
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
  runtime.run(elapsed=>{clock.advance(elapsed,1,tick);if(clock.running) readings();else if(editing)context.position()})
  return ()=>{transforms.dispose();gestures.dispose();scene.onPointerObservable.remove(pick);clearGhost();gizmos.dispose();world.dispose();ui.replaceChildren();canvas.classList.remove('sandbox-world');runtime.dispose()}
}
