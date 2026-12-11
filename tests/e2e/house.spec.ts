import { expect,test } from '@playwright/test'

test('casa comune, catalogo, pose e scavo dalla build pubblicabile',async({page},info)=>{
  const touch=info.project.name==='touch'
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=casa')
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const press=async(name:string)=>{if(touch)await button(name).tap();else await button(name).click()}
  const canvas=page.getByLabel('Terreno del pianoro')
  const point=async(x:number,y:number)=>{
    const box=(await canvas.boundingBox())!,position={x:x*box.width,y:y*box.height}
    if(touch)await canvas.tap({position});else await canvas.click({position})
  }
  await expect(page.getByRole('heading',{name:'La casa comune'})).toBeVisible()
  for(const name of ['Argilla','Canne palustri','Rami flessibili']){
    await press(name)
    await expect(button('Aggiungi al piano')).toBeDisabled()
    await press('‹ Catalogo')
  }
  await press('Palo di legno')
  await point(.53,.57)
  await expect(page.locator('.estimate')).toContainText('2 persone')
  await press('Aggiungi al piano')
  await press('Palo di legno')
  await expect(page.locator('.stock')).toContainText('7 pali')
  await point(.53,.57)
  await expect(page.locator('.estimate')).toContainText('occupato')
  await press('‹ Catalogo')
  await press('Strumenti')
  await press('Corda vegetale')
  await point(.72,.72)
  await expect(button('Aggiungi al piano')).toBeDisabled()
  await point(.53,.57)
  await expect(button('Aggiungi al piano')).toBeEnabled()
  await press('Aggiungi al piano')
  await press('Pala di legno')
  await point(.59,.60);await point(.69,.72)
  const estimate=page.locator('.estimate')
  await expect(estimate).toContainText('m³')
  const shallow=await estimate.textContent()
  await page.getByRole('slider').fill('30')
  await expect(estimate).toContainText('30 cm')
  expect(await estimate.textContent()).not.toBe(shallow)
  await press('Aggiungi al piano')
  await press('Piano 3')
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(3)
  await press('Rimuovi ultima voce')
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2)
  await press('Chiudi piano')
  await expect(button('Piano 2')).toBeVisible()
  expect(errors).toEqual([])
})
