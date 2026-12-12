import { expect,test } from '@playwright/test'
import type { Page } from '@playwright/test'

const url=process.env.SANDBOX_PREVIEW_URL??'http://127.0.0.1:4184/from-zero/'
type Point={x:number;y:number}

async function setup(page:Page){
  await page.goto(url)
  await page.locator('#material').waitFor()
  await page.locator('#tools').click()
  const {width,height}=(await page.locator('#world').boundingBox())!
  await page.locator('#world').click({position:{x:width*.59,y:height*.46}})
  await expect(page.locator('#selection option')).toHaveCount(2)
}
async function clearPoint(page:Page):Promise<Point>{
  return page.evaluate(()=>{
    const height=document.querySelector('#world')!.clientHeight
    for(const y of [.68,.6,.77,.48,.30])for(const x of [.66,.45,.32,.76]){
      const p={x:Math.round(innerWidth*x),y:Math.round(height*y)}
      if([-30,0,30].every(d=>document.elementFromPoint(p.x+d,p.y)?.id==='world'))return p
    }
    throw Error('Nessuna zona libera della vista')
  })
}
async function swipe(page:Page,touch:boolean,dx:number,dy:number,origin?:Point,cancel=false) {
  const p=origin??await clearPoint(page)
  if(!touch){
    await page.mouse.move(p.x,p.y);await page.mouse.down()
    await page.mouse.move(p.x+dx,p.y+dy,{steps:5})
    if(cancel)await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.mouse.up();return
  }
  const client=await page.context().newCDPSession(page)
  try {
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]})
    for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+dx*i/5,y:p.y+dy*i/5,id:1}]})
    await client.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]})
  }finally{await client.detach()}
}
const value=async(page:Page,id:string)=>Number(await page.locator('#'+id).inputValue())
const axis=(page:Page,name:string)=>page.locator('#gestureAxes').getByRole('button',{name,exact:true}).click()
const tool=(page:Page,mode:string)=>page.locator('[data-piece='+mode+']').click()

test('S6 trasforma sui tre assi con trascinamenti, duplica ed elimina con annullamento',async({page},info)=>{
  await setup(page)
  const touch=info.project.name==='touch'
  await tool(page,'move')
  await expect(page.locator('#viewLock')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#pieceTools input')).toHaveCount(0)
  for(const [i,name] of ['X','Y','Z'].entries()){
    const before=await value(page,'pos'+i)
    await axis(page,name);await swipe(page,touch,20,-8)
    expect(await value(page,'pos'+i)).toBeGreaterThan(before+.1)
    await expect(page.locator('[data-piece=move]')).toHaveAttribute('aria-pressed','true')
  }
  await tool(page,'size')
  for(const [i,name] of ['X','Y','Z'].entries()){
    const before=await value(page,'size'+i)
    await axis(page,name);await swipe(page,touch,17,0)
    expect(await value(page,'size'+i)).toBeGreaterThan(before+.07)
  }
  await tool(page,'turn');await axis(page,'Y')
  await swipe(page,touch,28,0)
  expect(await value(page,'rot1')).toBeCloseTo(28,1)
  const original=await page.locator('#selection').inputValue()
  await page.locator('#copyPiece').click()
  const copy=await page.locator('#selection').inputValue()
  expect(copy).not.toBe(original);await expect(page.locator('#selection option')).toHaveCount(3)
  expect(await value(page,'rot1')).toBeCloseTo(28,1)
  await page.locator('#removePiece').click();await expect(page.locator('#selection option')).toHaveCount(2)
  await page.locator('#tools').click();await page.locator('[data-tab=project]').click();await page.locator('#undo').click()
  await expect(page.locator('#selection option')).toHaveCount(3)
  await expect(page.locator('#selection option').last()).toHaveAttribute('value',copy)
})

test('S6 camera bloccata, maniglia di scala e gesto interrotto',async({page},info)=>{
  await setup(page)
  const touch=info.project.name==='touch'
  await page.locator('#viewLock').click()
  const dock=page.locator('#pieceTools'), canvas=page.locator('#world')
  expect((await dock.boundingBox())!.y).toBeGreaterThanOrEqual((await canvas.boundingBox())!.height)
  await tool(page,'move')
  await axis(page,'X')
  const box=page.locator('#pieceGuides g').first()
  await expect(page.locator('#pieceGuides')).toBeVisible()
  const tools=(await dock.boundingBox())!, transport=(await page.locator('footer').boundingBox())!
  expect(tools.y+tools.height).toBeLessThan(transport.y)
  await expect(page.locator('#pieceGuides g').nth(1)).toHaveCSS('opacity','0.28')
  const path=box.locator('path')
  const initial=await path.getAttribute('d')
  await swipe(page,touch,28,-8)
  await expect.poll(()=>path.getAttribute('d')).not.toBe(initial)
  await page.waitForTimeout(120)
  const moved=await path.getAttribute('d')
  await page.mouse.wheel(0,-230)
  await page.waitForTimeout(200)
  expect(await path.getAttribute('d')).toBe(moved)
  await tool(page,'size')
  const corner=page.locator('[data-corner="3"]'),b=(await corner.boundingBox())!
  await swipe(page,touch,22,18,{x:b.x+b.width/2,y:b.y+b.height/2})
  const size=await value(page,'size0')
  expect(size).toBeGreaterThan(1.15);expect(await value(page,'size1')).toBeCloseTo(size,3)
  await swipe(page,touch,21,0,undefined,true)
  expect(await value(page,'size0')).toBeCloseTo(size,5)
  await page.locator('#viewLock').click()
  await expect(page.locator('#viewLock')).toHaveAttribute('aria-pressed','false')
  await expect(page.locator('#sizeFrame')).toBeHidden()
  await expect(page.locator('#pieceGuides')).toBeHidden()
  await swipe(page,touch,70,25)
})

test('S6 spostamento libero, profondità, pizzico e torsione',async({page},info)=>{
  await setup(page);await tool(page,'move')
  const touch=info.project.name==='touch',before=await value(page,'pos1')
  await swipe(page,touch,8,-40)
  expect(await value(page,'pos1')).toBeGreaterThan(before+.35)
  const client=await page.context().newCDPSession(page)
  async function two(dx:number,dy:number,gap:number,angle:number){
    const p=await clearPoint(page)
    const points=(t:number)=>[-1,1].map((sign,i)=>({x:p.x+t*dx+sign*(25+gap*t)*Math.cos(angle*t),
      y:p.y+t*dy+sign*(25+gap*t)*Math.sin(angle*t),id:i+1}))
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0).slice(0,1)})
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0)})
    for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(i/5)})
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  try{
    const z=await value(page,'pos2'),height=await value(page,'pos1')
    await two(0,-35,0,0)
    expect(Math.abs(await value(page,'pos2')-z)).toBeGreaterThan(.25)
    expect(await value(page,'pos1')).toBeCloseTo(height,3)
    await tool(page,'size');await two(0,0,12,0)
    expect(await value(page,'size0')).toBeCloseTo(1.48,1)
    await two(0,0,-8,0);expect(await value(page,'size0')).toBeCloseTo(1,1)
    await tool(page,'turn');await two(0,0,0,.4)
    const angles=await Promise.all([0,1,2].map(i=>value(page,'rot'+i)))
    expect(Math.hypot(...angles)).toBeGreaterThan(15)
    await page.locator('#run').click();await expect(page.locator('#mode')).toHaveText('Simulazione')
    await expect(page.locator('#pieceTools')).toBeHidden()
  }finally{await client.detach()}
})

test('S6 diametro e altezza del cilindro e dimensioni esatte nel pannello',async({page},info)=>{
  const touch=info.project.name==='touch'
  await page.goto(url);await page.locator('#shape').selectOption('cylinder')
  const {width,height}=(await page.locator('#world').boundingBox())!
  await page.locator('#world').click({position:{x:width*.51,y:height*.43}})
  await tool(page,'size')
  await axis(page,'Diametro');await swipe(page,touch,24,0)
  const diameter=await value(page,'size0')
  expect(diameter).toBeGreaterThan(1.1);expect(await value(page,'size2')).toBeCloseTo(diameter,4)
  expect(await value(page,'size1')).toBe(1)
  await axis(page,'Altezza');await swipe(page,touch,0,-25)
  expect(await value(page,'size1')).toBeGreaterThan(1.1);expect(await value(page,'size0')).toBeCloseTo(diameter,4)
  await tool(page,'size')
  await page.locator('#preciseControls summary').click()
  await page.locator('#size1').fill('2.5');await page.locator('#put').click()
  await expect(page.locator('#feedback')).toHaveText('Pezzo confermato.')
  expect(await value(page,'pos1')).toBeCloseTo(1.251,2)
  await page.locator('[data-tab=project]').click();await page.locator('#undo').click()
  expect(await value(page,'size1')).toBeLessThan(1.5)
  await page.locator('#undo').click()
  expect(await value(page,'size1')).toBeCloseTo(1,4)
  expect(await value(page,'size0')).toBeCloseTo(diameter,4)
})
