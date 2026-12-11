import { expect,test } from '@playwright/test'
import type { Page } from '@playwright/test'

const entry=process.env.SANDBOX_PREVIEW_URL??'http://127.0.0.1:4184/from-zero/'
const xy=(page:Page,x:number,y:number)=>{
  const size=page.viewportSize()!
  return {x:Math.round(x*size.width),y:Math.round(y*size.height)}
}
async function drag(page:Page,touch:boolean,x:number,y:number,dx:number) {
  if(!touch){
    await page.mouse.move(x,y);await page.mouse.down()
    await page.mouse.move(x+dx,y,{steps:6});await page.mouse.up();return
  }
  const session=await page.context().newCDPSession(page)
  try {
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    for(let i=1;i<=6;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/6,y}]})
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }finally{await session.detach()}
}
async function pixel(page:Page,x:number,y:number){
  const shot=await page.screenshot({clip:{x:x-2,y:y-2,width:5,height:5},scale:'css'})
  return page.evaluate(async data=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode()
    const c=document.createElement('canvas').getContext('2d')!
    c.drawImage(img,0,0);const rgba=c.getImageData(0,0,5,5).data
    return [0,1,2].map(channel=>Array.from({length:25},(_,i)=>rgba[i*4+channel]).reduce((a,b)=>a+b)/25)
  },shot.toString('base64'))
}

test('S5 posa immediata, presa diretta, dimensioni, rotazione e caduta con Simula',async({page},info)=>{
  const touch=info.project.name==='touch'
  const tap=(x:number,y:number)=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y)
  await page.goto(entry);await page.locator('#material').selectOption('wood');await page.locator('#shape').selectOption('box')
  const point=xy(page,.54,.43),empty=xy(page,.83,.44)
  await tap(point.x,point.y)
  const id=await page.locator('#selection').inputValue()
  expect(id).not.toBe('')
  await tap(empty.x,empty.y);await expect(page.locator('#pieceTools')).toBeHidden()
  await tap(point.x,point.y-12);await expect(page.locator('#selection')).toHaveValue(id)
  const x=Number(await page.locator('#pos0').inputValue())
  await drag(page,touch,point.x,point.y-12,-48)
  expect(Math.abs(Number(await page.locator('#pos0').inputValue())-x)).toBeGreaterThan(.2)
  await expect(page.locator('#selection option')).toHaveCount(2)
  // Exact dimensions and absolute poses now live in the side inspector.
  await page.locator('#preciseControls summary').click()
  await page.locator('#size0').fill('2');await page.locator('#size1').fill('0.4')
  await page.locator('#pos1').fill('0.201');await page.locator('#put').click()
  await expect(page.locator('#size0')).toHaveValue('2')
  await page.locator('#rot1').fill('30');await page.locator('#put').click()
  expect(Number(await page.locator('#rot1').inputValue())).toBeCloseTo(30,4)
  await page.locator('#pos1').fill('3.201');await page.locator('#put').click()
  expect(Number(await page.locator('#pos1').inputValue())).toBeGreaterThan(3)
  await page.locator('#run').click()
  await expect.poll(async()=>parseFloat((await page.locator('time').textContent())!)).toBeGreaterThan(1.1)
  await page.locator('#run').click()
  await page.locator('[data-tab=force]').click();await page.locator('#science summary').click()
  await expect(page.locator('#bodyStats')).toContainText('Centro (m)')
  const y=Number((await page.locator('#bodyStats').innerText()).split('\n')[0].split('/')[1])
  expect(y).toBeCloseTo(.2,1)
})

test('S5 cielo, tre superfici e fondo scavato cambiano nei pixel della vista',async({page})=>{
  await page.goto(entry);await page.locator('#tools').click()
  const sky=xy(page,.8,.16),soil=xy(page,.50,.50)
  const skyColor=()=>pixel(page,sky.x,sky.y), soilColor=()=>pixel(page,soil.x,soil.y)
  const air=await skyColor()
  await page.locator('#air').selectOption('vacuum')
  await expect.poll(async()=>air[2]-(await skyColor())[2]).toBeGreaterThan(100)
  const compact=await soilColor()
  await page.locator('#tools').click();await page.locator('[data-tab=earth]').click()
  async function ground(kind:string){
    await page.locator('#groundKind').selectOption(kind);await page.locator('#tools').click()
    const color=await soilColor();await page.locator('#tools').click();return color
  }
  const sand=await ground('sand'),rock=await ground('rock')
  expect(sand[0]-compact[0]).toBeGreaterThan(30);expect(rock[2]-rock[0]).toBeGreaterThan(5)
  await page.locator('#groundKind').selectOption('compact')
  await page.locator('#radius').fill('2');await page.locator('#depth').fill('0.7')
  await page.locator('#earthApply').click();await expect(page.locator('#earthStock')).toContainText('-0.700')
  await page.locator('#tools').click()
  expect(compact[0]-(await soilColor())[0]).toBeGreaterThan(15)
})

test('S5 giunto contestuale fra due pezzi dalla vista',async({page},info)=>{
  const touch=info.project.name==='touch'
  const world=page.locator('#world')
  const tap=(x:number,y:number)=>touch?world.tap({position:{x,y}}):world.click({position:{x,y}})
  await page.goto(entry);await page.locator('#newPiece').waitFor()
  const target=xy(page,.72,.44),source=xy(page,.36,.46)
  await tap(target.x,target.y);await expect(page.locator('#selection option')).toHaveCount(2)
  await page.locator('#material').selectOption('iron');await tap(source.x,source.y)
  await expect(page.locator('#selection option')).toHaveCount(3)
  for(const [kind,label] of [['rigid','Unione rigida'],['hinge','Cerniera'],['rope','Corda']]){
    await page.locator('[data-piece=link]').click();await page.locator('#pieceKind').selectOption(kind)
    if(touch){
      await expect(page.locator('aside')).toBeHidden()
      await expect.poll(async()=>(await page.locator('#pieceTools').boundingBox())!.y).toBeGreaterThan(target.y)
    }
    await tap(target.x,target.y-12)
    await expect(page.locator('#feedback')).toHaveText('Collegamento aggiunto.')
    await page.locator('[data-tab=links]').click();await expect(page.locator('#linkList')).toContainText(label)
    await page.locator('[data-tab=project]').click();await page.locator('#undo').click()
    await page.locator('[data-tab=links]').click();await expect(page.locator('#linkList')).toBeEmpty()
    await page.locator('[data-tab=objects]').click()
  }
})

test('S5 Simula acquisisce anche un’anteprima sollevata o segnala una posa invalida',async({page})=>{
  await page.goto(entry);await page.locator('#preciseControls summary').click()
  await page.locator('#pos1').fill('4');await page.locator('#preview').click()
  await page.locator('#run').click();await expect(page.locator('#selection option')).toHaveCount(2)
  await expect.poll(async()=>parseFloat((await page.locator('time').textContent())!)).toBeGreaterThan(1.1)
  await page.locator('#run').click();await page.locator('[data-tab=force]').click();await page.locator('#science summary').click()
  await expect(page.locator('#bodyStats')).toContainText('Centro (m)')
  expect(Number((await page.locator('#bodyStats').innerText()).split('/')[1])).toBeCloseTo(.5,1)
  await page.locator('#reset').click();await page.locator('[data-tab=objects]').click()
  await page.locator('#pos1').fill('-0.6');await page.locator('#run').click()
  await expect(page.locator('#mode')).toHaveText('Costruzione');await expect(page.locator('#viewFeedback')).toContainText('sotto')
})

test('S5 il legno e la sua anteprima coprono il cielo sottostante',async({page})=>{
  await page.goto(entry);await page.locator('#preciseControls summary').click()
  await page.locator('#pos1').fill('9');await page.locator('#put').click();await page.locator('#focus').click()
  const at=xy(page,.5,.5)
  async function opaque(){
    await page.locator('#air').selectOption('air')
    const wood=await pixel(page,at.x,at.y)
    expect(wood[0]).toBeGreaterThan(wood[2]+30)
    await page.locator('#air').selectOption('vacuum')
    const darkSky=await pixel(page,at.x,at.y)
    expect(Math.max(...wood.map((v,i)=>Math.abs(v-darkSky[i])))).toBeLessThan(12)
  }
  await opaque();await page.locator('#preview').click();await opaque()
})
