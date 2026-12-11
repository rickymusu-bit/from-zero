import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Runtime } from '../physics/runtime'
import { landscape } from './land'
import { catalog,distance,excavation,materialEstimate,river,type Item,type Point } from './catalog'
import './house.css'

type Category='Materiali'|'Strumenti'
interface Order {item:Item; summary:string; mesh:Mesh}
const fmt=(n:number,digits=1)=>n.toLocaleString('it-IT',{maximumFractionDigits:digits})
const duration=(s:number)=>s<60?Math.ceil(s)+' s':fmt(s/60)+' min'
const keys=Object.keys(catalog) as Item[]
const mark='<i class="house-emblem" aria-hidden="true">⌂</i>'

export function play(runtime:Runtime,canvas:HTMLCanvasElement,ui:HTMLElement) {
  document.body.classList.add('house')
  runtime.engine.resize()
  canvas.setAttribute('aria-label','Terreno del pianoro')
  const land=landscape(runtime.scene,canvas)
  ui.innerHTML=`<header class="house-header"><div class="identity">${mark}<strong>From Zero</strong></div><span class="period">Italia centrale <b>·</b> VIII secolo a.C.</span><button class="ledger" aria-expanded="false">Piano <b>0</b></button></header>
  <aside class="book" aria-label="Catalogo di cantiere"><div class="book-intro"><h1>La casa comune</h1><p>Prepara un riparo per due famiglie.</p></div><div class="book-content"></div></aside>
  <div class="map-label"><i></i>Pianoro sul torrente</div>
  <div class="view-controls" aria-label="Vista del terreno"><button aria-label="Ruota la vista" title="Ruota la vista">↻</button><button aria-label="Avvicina" title="Avvicina">+</button><button aria-label="Allontana" title="Allontana">−</button></div>
  <p class="map-tip" role="status"></p><dialog class="plan-dialog"><header><h2>Piano di lavoro</h2><button aria-label="Chiudi piano">×</button></header><div class="plan-list"></div></dialog>`
  const el=<T extends HTMLElement>(s:string)=>ui.querySelector<T>(s)!
  const content=el('.book-content'),tip=el('.map-tip'),dialog=el<HTMLDialogElement>('dialog')
  const orders:Order[]=[]
  let category:Category='Materiali',item:Item|undefined
  let a:Point|undefined,b:Point|undefined,attach:Vector3|undefined
  let angle=0,depth=.15,draft:Mesh|undefined,valid=false,summary='',instruction=''
  function say(message:string) { tip.textContent=message }
  const available=(id:Item)=>{
    const data=catalog[id]
    return 'stock' in data ? data.stock-orders.filter(o=>o.item===id).length : Infinity
  }
  function clearDraft(){draft?.dispose();draft=undefined;a=b=attach=undefined;valid=false;summary=''}
  function showCatalog(message='Scegli un materiale o uno strumento.') {
    clearDraft();item=undefined
    content.innerHTML=`<nav class="categories" aria-label="Catalogo"><button>Materiali</button><button>Strumenti</button></nav>
      <div class="cards"></div>`
    for(const button of content.querySelectorAll<HTMLButtonElement>('nav button')){
      button.setAttribute('aria-pressed',String(button.textContent===category))
      button.onclick=()=>{category=button.textContent as Category;showCatalog()}
    }
    const cards=el('.cards')
    for(const id of keys.filter(k=>catalog[k].category===category)){
      const data=catalog[id],btn=document.createElement('button')
      btn.className='catalog-card';btn.disabled=available(id)<=0
      btn.setAttribute('aria-label',data.name)
      btn.innerHTML=`<div class="specimen"><img src="${data.image}" alt=""></div><div class="card-caption"><small>${data.use}</small><strong>${data.name}</strong><span aria-hidden="true">›</span></div>`
      btn.onclick=()=>select(id);cards.append(btn)
    }
    say(message)
  }
  function select(id:Item) {
    clearDraft();item=id;angle=0;depth=.15
    const data=catalog[id]
    instruction=id==='rope'?'Tocca un punto su uno dei pali a terra.':id==='spade'?'Indica due angoli dello scavo o trascina sul terreno.':'Tocca il terreno per provare una posizione.'
    content.innerHTML=`<button class="back">‹ Catalogo</button><div class="item-title"><img src="${data.image}" alt=""><div><small>${data.use}</small><h2>${data.name}</h2></div></div>
      <p class="description">${data.description}</p>
      ${'kg' in data?`<p class="stock">${data.kg} kg · ${available(id)} ${data.unit} disponibili</p><label>Orientamento <output>0°</output><input type="range" min="0" max="180" step="5" value="0"></label>`:id==='spade'?'<label>Profondità <output>15 cm</output><input type="range" min="5" max="45" step="5" value="15"></label>':'<button class="locate">Inquadra i pali del deposito</button>'}
      <p class="estimate" aria-live="polite"></p><button class="commit" disabled>Aggiungi al piano</button>`
    el<HTMLButtonElement>('.back').onclick=()=>showCatalog()
    const range=content.querySelector('input')
    if(range)range.oninput=()=>{
      if(id==='spade')depth=Number(range.value)/100
      else angle=Number(range.value)*Math.PI/180
      el('output').textContent=range.value+(id==='spade'?' cm':'°');update()
    }
    const locate=content.querySelector<HTMLButtonElement>('.locate')
    if(locate)locate.onclick=()=>{land.camera.setTarget(land.coords(-3,.5));land.camera.radius=9}
    el<HTMLButtonElement>('.commit').onclick=commit
    update()
  }
  function occupied(x:number,z:number,margin:number) {
    return [...land.stock,...orders.filter(o=>catalog[o.item].category==='Materiali').map(o=>o.mesh)].some(m=>{
      m.computeWorldMatrix(true)
      const box=m.getBoundingInfo().boundingBox
      return x>box.minimumWorld.x-margin && x<box.maximumWorld.x+margin && z>box.minimumWorld.z-margin && z<box.maximumWorld.z+margin
    })
  }
  function blocked(x:number,z:number,margin=0) {
    if(Math.max(Math.abs(x),Math.abs(z))>13.7)return 'Scegli un punto dentro il pianoro.'
    if(land.grid.surface(x,z)<-.26)return 'Qui passa il torrente. Scegli terreno asciutto.'
    if(x>river(z))return 'Questa sponda è separata dal deposito. Scegli un punto sul pianoro.'
    if(occupied(x,z,margin))return 'Lo spazio è occupato. Prova un altro punto.'
    return ''
  }
  function update(){
    if(!item)return
    draft?.dispose();draft=undefined;valid=false;summary=''
    let problem=''
    if(item==='spade' && a){
      draft=b?land.outline(a,b):land.pin(land.coords(a.x,a.z))
      if(b){
        const {volume,area,people,seconds}=excavation(a,b,depth)
        if(area<.06)problem='Allarga lo scavo.'
        // Verify the same sampled ground across the whole selected rectangle.
        const nx=Math.ceil(Math.abs(a.x-b.x)/.25),nz=Math.ceil(Math.abs(a.z-b.z)/.25)
        for(let i=0;i<=nx && !problem;i++)for(let j=0;j<=nz && !problem;j++)
          problem=blocked(a.x+(b.x-a.x)*i/Math.max(1,nx),a.z+(b.z-a.z)*j/Math.max(1,nz),.1)
        summary=`${fmt(area,2)} m² · ${fmt(depth*100)} cm · ${fmt(volume,3)} m³ · ${people} persona · circa ${duration(seconds)}`
      }
    } else if(item==='rope' && attach){
      draft=land.pin(attach);summary='Punto di legatura · 1 persona'
    } else if(item!=='rope' && item!=='spade' && a){
      const id=item,p=a,{length,width}=catalog[id]
      const along=new Vector3(Math.cos(angle),0,-Math.sin(angle)),cross=new Vector3(-along.z,0,along.x)
      const center=land.grid.surface(p.x,p.z)
      const n=Math.ceil(length/.18)
      for(let j=0;j<=n && !problem;j++)for(const side of [-.5,0,.5]){
        const u=(j/n-.5)*length,x=p.x+u*along.x+side*width*cross.x,z=p.z+u*along.z+side*width*cross.z
        problem=blocked(x,z,.05)
        if(!problem && Math.abs(land.grid.surface(x,z)-center)>.24)problem='Il terreno è troppo irregolare per questo appoggio.'
        if(problem)break
      }
      draft=land.model(id,p,angle,true)
      if(problem)draft.material=land.refused
      const {people,seconds}=materialEstimate(id,p)
      summary=`${people} ${people===1?'persona':'persone'} · circa ${duration(seconds)} dal deposito`
    }
    valid=!!summary && !problem
    el('.estimate').textContent=problem || summary || (item==='spade'&&a?'Indica il secondo angolo.':instruction)
    el<HTMLButtonElement>('.commit').disabled=!valid
    say(problem || (valid?'Anteprima pronta. Puoi cambiare punto o confermare.':item==='spade'&&a?'Indica il secondo angolo.':instruction))
  }
  function commit(){
    if(!item || !valid || !draft)return
    let mesh=draft
    if(item!=='spade' && item!=='rope' && a){
      mesh=land.model(item,a,angle,true)
      mesh.isPickable=true
      draft.dispose()
    }
    orders.push({item,summary,mesh});draft=undefined
    el('.ledger b').textContent=String(orders.length)
    const name=catalog[item].name
    showCatalog(name+' nel piano di lavoro.')
  }
  function ledger(){
    const list=el('.plan-list')
    list.innerHTML=orders.length?`<ol>${orders.map(o=>`<li><strong>${catalog[o.item].name}</strong><small>${o.summary}</small></li>`).join('')}</ol><button class="undo">Rimuovi ultima voce</button>`:'<p>Il piano è vuoto. Scegli un materiale o uno strumento dal catalogo.</p>'
    const undo=list.querySelector<HTMLButtonElement>('.undo')
    if(undo)undo.onclick=()=>{orders.pop()!.mesh.dispose();el('.ledger b').textContent=String(orders.length);showCatalog();ledger()}
    if(!dialog.open)dialog.showModal()
    el('.ledger').setAttribute('aria-expanded','true')
  }
  el<HTMLButtonElement>('.ledger').onclick=ledger
  el<HTMLButtonElement>('dialog header button').onclick=()=>dialog.close()
  dialog.onclose=()=>el('.ledger').setAttribute('aria-expanded','false')
  const [rotate,plus,minus]=ui.querySelectorAll<HTMLButtonElement>('.view-controls button')
  rotate.onclick=()=>{land.camera.alpha+=Math.PI/8}
  plus.onclick=()=>{land.camera.radius=Math.max(6,land.camera.radius-2)}
  minus.onclick=()=>{land.camera.radius=Math.min(30,land.camera.radius+2)}
  function at(e:PointerEvent,poles=false){return land.pick(e,poles)?.pickedPoint??undefined}
  let down:{id:number;x:number;y:number;start?:Vector3;alpha:number}|undefined
  canvas.onpointerdown=e=>{
    if(down || !e.isPrimary || e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    down={id:e.pointerId,x:e.clientX,y:e.clientY,start:at(e),alpha:land.camera.alpha}
  }
  canvas.onpointermove=e=>{
    if(down?.id!==e.pointerId)return
    const dx=e.clientX-down.x,dy=e.clientY-down.y
    if(Math.hypot(dx,dy)<6)return
    if(!item){land.camera.alpha=down.alpha-dx*.006;return}
    const p=at(e)
    if(!p)return
    if(item==='spade' && down.start){a=down.start;b=p}
    else if(item!=='rope')a=p
    else return
    update()
  }
  canvas.onpointerup=e=>{
    if(down?.id!==e.pointerId)return
    const gesture=down;down=undefined
    if(!item)return
    const p=at(e,item==='rope')
    if(!p){clearDraft();update();say(item==='rope'?'Scegli un punto sulla superficie di un palo.':'Tocca il terreno del pianoro.');return}
    if(item==='rope')attach=p
    else if(item==='spade'){
      if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6 && gesture.start){a=gesture.start;b=p}
      else if(a && !b && distance(a,p)>.02)b=p
      else {a=p;b=undefined}
    }else a=p
    update()
  }
  canvas.onpointercancel=()=>{down=undefined;if(item){clearDraft();update()}}
  canvas.onwheel=e=>{e.preventDefault();land.camera.radius=Math.max(6,Math.min(30,land.camera.radius+Math.sign(e.deltaY)))}
  showCatalog();runtime.run()
  return ()=>{clearDraft();land.dispose();runtime.dispose()}
}
