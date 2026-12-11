import {expect,test} from '@playwright/test'
import type {Page} from '@playwright/test'
import type {Triple,Shape,Solid} from '../../src/science/solids'

async function workbench(page:Page,touch:boolean) {
  await page.goto('http://127.0.0.1:4184/from-zero/')
  await page.locator('#preciseControls summary').click()
  await expect(page.locator('#put')).toBeVisible()
  const press=async(selector:string)=>{const b=page.locator(selector);if(touch)await b.tap();else await b.click()}
  const tab=(name:string)=>press(`[data-tab="${name}"]`)
  async function fields(values:Record<string,string|number>) {
    // Exercise the production form's input handlers, including the preview and inspector.
    await page.evaluate(values=>{
      for(const [id,value] of Object.entries(values)){
        const field=document.getElementById(id) as HTMLInputElement
        field.value=String(value);field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}))
      }
    },values)
  }
  const axes=(prefix:string,values:Triple)=>Object.fromEntries(values.map((v,i)=>[prefix+i,v]))
  async function part(size:Triple,pos:Triple,shape:Shape='box',material:Solid='wood',angles:Triple=[0,0,0]) {
    await tab('objects')
    await page.locator('#selection').selectOption('')
    await fields({shape,material,...axes('size',size),...axes('pos',pos),...axes('rot',angles)})
    await press('#put');await expect(page.locator('#feedback')).toHaveText('Pezzo confermato.')
  }
  async function joint(kind:string,i:number,a:Triple,j:number,b:Triple,axis:Triple=[0,0,1],slack=.1){
    await tab('links');await page.locator('#bodyA').selectOption({index:i});await page.locator('#bodyB').selectOption({index:j})
    await fields({kind,...axes('anchorA',a),...axes('anchorB',b),...axes('axis',axis),slack})
    await press('#join');await expect(page.locator('#feedback')).toHaveText('Collegamento aggiunto.')
  }
  async function step(n:number) {
    await page.locator('#step').evaluate((button,n)=>{for(let i=0;i<n;i++)(button as HTMLButtonElement).click()},n)
  }
  async function force(i:number,a:Triple,dir:Triple,n:number){
    await tab('force');await page.locator('#forceBody').selectOption({index:i})
    await fields({...axes('forcePoint',a),...axes('direction',dir),newtons:n})
    await press('#forceStart');await expect(page.locator('#forceState')).not.toHaveText('Forza esterna 0 N')
  }
  async function stats(i:number){
    await tab('force')
    const detail=page.locator('#science')
    if(!await detail.evaluate(el=>(el as HTMLDetailsElement).open))await press('#science summary')
    await page.locator('#forceBody').selectOption({index:i})
    const lines=(await page.locator('#bodyStats').innerText()).split('\n')
    return lines.map(line=>line.slice(line.indexOf(')')+1).trim().split(' / ').map(Number))
  }
  return {press,tab,fields,axes,part,joint,step,force,stats}
}

test('S4 goniometro, 120 passi, storia, salvataggio e adozione',async({page},info)=>{
  test.setTimeout(150000)
  const {tab,press,fields,part,axes,joint,step,stats}=await workbench(page,info.project.name==='touch')
  await part([1,1,1],[0,3,0]);await part([1,1,1],[1,3,0],'box','iron')
  await joint('hinge',0,[.5,0,0],1,[-.5,0,0])
  await tab('objects');await page.locator('#air').selectOption('vacuum')
  await tab('earth');await page.locator('#groundKind').selectOption('sand')
  await press('#earthApply')
  const stock=await page.locator('#earthStock').textContent()
  await tab('project');await page.locator('#hz').selectOption('120');await press('#save')
  await press('#undo');await expect(page.locator('#hz')).toHaveValue('60')
  await press('#redo');await expect(page.locator('#hz')).toHaveValue('120')
  await tab('measure')
  for(const [end,expected] of [[[0,1,0],'90.0°'],[[.5,Math.sqrt(3)/2,0],'60.0°']] as [Triple,string][]){
    await press('#angle')
    if(!await page.locator('#measure details').evaluate(el=>(el as HTMLDetailsElement).open))await press('#measure summary')
    for(const point of [[1,0,0],[0,0,0],end] as Triple[]){await fields(axes('point',point));await press('#point')}
    await expect(page.locator('#readings output').last()).toHaveText(expected)
  }
  await press('#watchToggle');await step(120);await expect(page.locator('#watch')).toHaveText('1.000 s')
  const current=(await stats(0))[0][1]
  expect(current).toBeLessThan(2)
  await press('#build');await press('#useCurrent')
  expect((await stats(0))[0][1]).toBeCloseTo(current,3)
  expect((await stats(0))[1]).toEqual([0,0,0])
  await tab('project');await press('#load')
  await expect(page.locator('#feedback')).toHaveText('Progetto caricato.')
  expect((await stats(0))[0][1]).toBe(3)
  await tab('objects');await expect(page.locator('#air')).toHaveValue('vacuum')
  await tab('links');await expect(page.locator('#linkList')).toContainText('Cerniera')
  await tab('earth');await expect(page.locator('#earthStock')).toHaveText(stock!)
  await expect(page.locator('#groundKind')).toHaveValue('sand')
})

test('S4 leva libera, pendolo e disco coassiale costruiti dal catalogo',async({page},info)=>{
  test.setTimeout(160000)
  const touch=info.project.name==='touch'
  let u=await workbench(page,touch)
  await u.part([.4,.8,.4],[0,.2,0],'cylinder','stone',[90,0,0])
  await u.part([2,.15,.4],[0,.475,0]);await u.step(1)
  await u.force(1,[.9,0,0],[0,-1,0],120);await u.step(15)
  expect(Math.abs((await u.stats(1))[3][2])).toBeGreaterThan(1)
  u=await workbench(page,touch)
  await u.part([1,1.4,1],[0,.7,0]);await u.part([.9,.18,.18],[.95,.7,0])
  await u.joint('hinge',0,[.5,0,0],1,[-.45,0,0]);await u.step(40)
  expect((await u.stats(1))[0][1]).toBeLessThan(.58)
  u=await workbench(page,touch)
  await u.part([1,1.4,1],[0,.7,0]);await u.part([.8,.12,.8],[.56,.7,0],'disc','wood',[0,0,90])
  await u.joint('hinge',0,[.5,0,0],1,[0,.06,0],[1,0,0]);await u.step(1)
  await u.force(1,[.4,0,0],[0,0,70],70);await u.step(15);await u.press('#forceStop')
  expect(Math.abs((await u.stats(1))[2][0])).toBeGreaterThan(1)
  expect((await u.stats(1))[0][0]).toBeCloseTo(.56,2)
})

test('S4 squadra a 90 gradi, due materiali e tiro di una corda',async({page},info)=>{
  test.setTimeout(160000)
  const touch=info.project.name==='touch'
  for(const material of ['wood','iron'] as const) {
    const u=await workbench(page,touch)
    await u.part([1,.2,.2],[0,.1,0]);await u.part([1,.2,.2],[.6,.1,.4],'box',material,[0,90,0])
    await u.joint('rigid',0,[.5,0,0],1,[.4,0,-.1]);await u.step(1)
    await u.force(1,[-.5,0,0],[1,0,0],8);await u.step(60)
    const a=await u.stats(0),b=await u.stats(1)
    expect(Math.abs(b[3][1]-a[3][1])).toBeCloseTo(90,0)
    expect(Math.hypot(...b[0].map((v,i)=>v-a[0][i]))).toBeCloseTo(Math.hypot(.6,.4),2)
  }
  const u=await workbench(page,touch)
  await u.part([.4,.4,.4],[0,.2,0]);await u.part([.4,.4,.4],[1.4,.2,0])
  await u.joint('rope',0,[.2,0,0],1,[-.2,0,0],[1,0,0],.1);await u.step(1)
  await u.force(1,[.2,0,0],[1,0,0],600);await u.step(30)
  expect((await u.stats(0))[0][0]).toBeGreaterThan(.03)
})

test('S4 trincea e confronto del blocco da mille chilogrammi',async({page},info)=>{
  test.setTimeout(150000)
  const touch=info.project.name==='touch',heights:number[]=[]
  for(const kind of ['compact','sand','rock']){
    const u=await workbench(page,touch)
    await u.tab('earth');await page.locator('#groundKind').selectOption(kind)
    const h=1000/(2600*.25)
    await u.part([.5,h,.5],[0,h/2,0],'box','stone')
    await expect(page.locator('#mass')).toHaveText(/^1\.?000 kg$/)
    await u.step(180)
    heights.push((await u.stats(0))[0][1])
    if(kind==='compact'){
      await u.press('#reset');await u.tab('earth');await u.fields({radius:1,depth:.35})
      for(const earthZ of [-.8,0,.8]){await u.fields({earthZ});await u.press('#earthApply')}
      await u.step(60)
      expect((await u.stats(0))[0][1]).toBeLessThan(h/2-.2)
    }
  }
  expect(heights[1]).toBeLessThan(heights[0]-.005);expect(heights[2]).toBeCloseTo(heights[0],2)
})

test('S4 trave collegata con carico crescente e attacchi dopo il cedimento',async({page},info)=>{
  test.setTimeout(120000)
  const u=await workbench(page,info.project.name==='touch')
  await u.part([1,1,1],[-4,.5,0]);await u.part([4,.08,.08],[-1.5,.9,0]);await u.part([.25,.25,.25],[.625,.9,0])
  await u.joint('rigid',0,[.5,.4,0],1,[-2,0,0]);await u.joint('rigid',1,[2,0,0],2,[-.125,0,0])
  await u.step(1);await u.force(2,[.125,0,0],[0,0,1],60);await u.step(12);await u.tab('links')
  await expect(page.locator('#stress')).not.toContainText('ceduta')
  await u.force(2,[.125,0,0],[0,0,1],40000)
  for(let i=0;i<8;i++){
    await u.step(1)
    if((await page.locator('#stress').textContent())!.includes('ceduta'))break
  }
  await u.press('#forceStop');await u.tab('links')
  await expect(page.locator('#stress')).toContainText('ceduta')
  await expect(page.locator('#linkList button')).toHaveCount(2)
  await u.tab('project');await u.press('#adopt');await expect(page.locator('#feedback')).toContainText('Stato adottato');await u.press('#save')
  await expect(page.locator('#feedback')).toContainText('salvato')
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('from-zero.sandbox.project.v1')!))
  expect(data.parts.length).toBe(4)
  expect(data.links[1].a.part).toBe(data.parts[2].id)
})

test('S4 caduta di due sfere in aria e vuoto misurata dalla strumentazione',async({page},info)=>{
  test.setTimeout(150000)
  const u=await workbench(page,info.project.name==='touch')
  await u.part([.1,.1,.1],[0,18,0],'sphere','wood');await u.part([.1,.1,.1],[1,18,0],'sphere','iron')
  async function contact() {
    await u.stats(0)
    return page.evaluate(()=>{
      const body=document.querySelector<HTMLSelectElement>('#forceBody')!,btn=document.querySelector<HTMLButtonElement>('#step')!
      const ticks=[0,0]
      for(let i=1;i<=145&&!ticks.every(Boolean);i++){
        btn.click()
        for(let j=0;j<2;j++){
          body.selectedIndex=j;body.dispatchEvent(new Event('change'))
          const y=Number(document.querySelector('#bodyStats')!.textContent!.split('\n')[0].split(' / ')[1])
          if(y<=.055&&!ticks[j])ticks[j]=i
        }
      }
      return ticks
    })
  }
  await u.tab('objects');await page.locator('#air').selectOption('vacuum')
  const vacuum=await contact()
  await u.press('#reset');await u.tab('objects');await page.locator('#air').selectOption('air')
  const air=await contact()
  expect(vacuum[0]).toBeGreaterThan(110);expect(vacuum[0]).toBe(vacuum[1])
  expect(air[0]).toBeGreaterThan(air[1]);expect(air[1]).toBeGreaterThan(110)
})

test('S4 scena da trenta pezzi, selezione multipla, reset e riapertura',async({page},info)=>{
  test.setTimeout(240000)
  const u=await workbench(page,info.project.name==='touch')
  await u.tab('earth');await page.locator('#groundKind').selectOption('rock')
  for(let row=0;row<5;row++)for(let col=0;col<6;col++)
    await u.part([1.2,.15,.15],[-6+1.2*col,.075,-4+row])
  for(const [a,b] of [[0,1],[2,3],[4,5]])await u.joint('rigid',a,[.6,0,0],b,[-.6,0,0])
  for(const i of [1,2]){
    await u.tab('objects');await page.locator('#selection').selectOption({index:i})
    await u.tab('project')
    if(!await page.locator('#project details').evaluate(el=>(el as HTMLDetailsElement).open))await u.press('#project summary')
    await u.press('#groupAdd')
  }
  await u.fields(u.axes('delta',[0,.2,0]));await u.press('#groupMove')
  await expect(page.locator('#feedback')).toHaveText('Selezione spostata.')
  await u.press('#save');await expect(page.locator('#feedback')).toContainText('salvato')
  for(let i=0;i<3;i++){await u.step(3);await u.press('#reset')}
  await u.tab('project');await u.press('#load')
  await u.stats(0);await expect(page.locator('#resources')).toContainText('30 corpi mobili')
  await u.step(2);await expect(page.locator('#resources')).toContainText('60 corpi mobili · 3 collegamenti')
  await u.press('#run')
  const intervals=await page.evaluate(async()=>{
    const samples:number[]=[]
    let previous=await new Promise<number>(resolve=>requestAnimationFrame(resolve))
    for(let i=0;i<36;i++){
      const now=await new Promise<number>(resolve=>requestAnimationFrame(resolve))
      samples.push(now-previous);previous=now
    }
    return samples.slice(6).sort((a,b)=>a-b)
  })
  await u.press('#run');console.log(JSON.stringify({profile:info.project.name,frameP50:intervals[15],frameP95:intervals[28]}))
})

test('S4 salvataggio illeggibile preserva il progetto aperto',async({page},info)=>{
  const u=await workbench(page,info.project.name==='touch')
  await u.part([.5,.5,.5],[1,1,1])
  await u.tab('project');await u.press('#save')
  await page.evaluate(()=>localStorage.setItem('from-zero.sandbox.project.v1','{"version":99,"parts":[]}'))
  await u.press('#load');await expect(page.locator('#feedback')).toContainText('non validi')
  await u.tab('objects');await expect(page.locator('#selection option')).toHaveCount(2)
  expect((await u.stats(0))[0]).toEqual([1,1,1])
})
