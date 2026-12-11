import { expect, test } from '@playwright/test'

test('sandbox vuota, navigazione, pausa, passo e ripristino',async ({page},info)=>{
  await page.goto('http://127.0.0.1:4184/from-zero/')
  const press = async (name:string) => {
    const button = page.getByRole('button',{name,exact:true})
    if (info.project.name==='touch') await button.tap()
    else await button.click()
  }
  await expect(page.getByRole('heading',{name:'Sandbox fisica'})).toBeVisible()
  await expect(page.getByLabel('Vista 3D della sandbox')).toBeVisible()
  await press('Centra vista')
  await press('Passo singolo')
  await expect(page.locator('time')).toHaveText('0.017 s')
  await press('Riprendi')
  await press('Pausa')
  const paused = await page.locator('time').textContent()
  await page.waitForTimeout(150)
  await expect(page.locator('time')).toHaveText(paused!)
  await press('Ripristina')
  await expect(page.locator('#mode')).toHaveText('Costruzione')
  await expect(page.locator('time')).toHaveText('0.000 s')
})

test('S1 posa, trasformazione, duplicazione e misure',async({page},info)=>{
  await page.goto('http://127.0.0.1:4184/from-zero/')
  const press=async(id:string)=>{const b=page.locator(id);if(info.project.name==='touch') await b.tap();else await b.click()}
  await press('#preciseControls summary')
  await page.locator('#shape').selectOption('disc')
  await page.locator('#size0').fill('0.8');await page.locator('#size1').fill('0.1')
  await page.locator('#pos1').fill('2')
  await press('#preview');await press('#put')
  await expect(page.locator('#selection option')).toHaveCount(2)
  await press('#duplicate');await press('#put')
  await expect(page.locator('#selection option')).toHaveCount(3)
  await page.locator('#rot0').fill('80')
  await page.locator('#snap').selectOption('90');await press('#put')
  await expect(page.locator('#rot0')).toHaveValue('90')
  await press('#delete');await expect(page.locator('#selection option')).toHaveCount(2)
  await press('[data-tab="measure"]')
  await press('#meter');await press('#measure summary');await press('#point')
  await page.locator('#point0').fill('3');await page.locator('#point1').fill('4')
  await press('#point');await expect(page.locator('#readings output')).toHaveText('5.000 m')
  await press('#watchToggle');await press('#step');await expect(page.locator('#watch')).toHaveText('0.017 s')
  await page.waitForTimeout(100);await expect(page.locator('#watch')).toHaveText('0.017 s')
  await press('#watchToggle');await press('#step');await expect(page.locator('#watch')).toHaveText('0.017 s')
  await press('#watchToggle');await press('#step');await expect(page.locator('#watch')).toHaveText('0.033 s')
  await press('#reset');await expect(page.locator('#watch')).toHaveText('0.000 s')
  await press('#readings button');await expect(page.locator('#readings output')).toHaveCount(0)
})

test('metro agganciato alla superficie segue la caduta e segnala la cancellazione',async({page},info)=>{
  await page.goto('http://127.0.0.1:4184/from-zero/')
  const press=async(id:string)=>{const b=page.locator(id);if(info.project.name==='touch') await b.tap();else await b.click()}
  await press('#preciseControls summary')
  await page.locator('#pos1').fill('3')
  await press('#put');await press('#focus')
  await press('[data-tab="measure"]');await press('#meter')
  const canvas=page.locator('#world'), bounds=(await canvas.boundingBox())!
  const position={x:bounds.width/2,y:bounds.height/2}
  if(info.project.name==='touch') await canvas.tap({position});else await canvas.click({position})
  await expect(page.locator('#feedback')).toContainText('secondo punto')
  await press('#measure summary');await press('#point')
  const distance=await page.locator('#readings output').textContent()
  await page.waitForTimeout(100);await expect(page.locator('#readings output')).toHaveText(distance!)
  await press('#step');await press('#step')
  await expect(page.locator('#readings output')).not.toHaveText(distance!)
  await press('#reset');await press('[data-tab="objects"]');await press('#delete');await press('[data-tab="measure"]')
  await expect(page.locator('#readings output')).toHaveText('Ancoraggio rimosso')
})

test('S2 unione tra superfici scelte e scollegamento esplicito',async({page},info)=>{
  await page.goto('http://127.0.0.1:4184/from-zero/')
  const press=async(id:string)=>{const b=page.locator(id);if(info.project.name==='touch') await b.tap();else await b.click()}
  await press('#preciseControls summary')
  await press('#put');await press('#duplicate');await page.locator('#pos0').fill('1');await press('#put')
  await press('[data-tab="links"]')
  await page.locator('#bodyA').selectOption({index:0});await page.locator('#bodyB').selectOption({index:1})
  await page.locator('#anchorA0').fill('.5');await page.locator('#anchorB0').fill('-.5')
  await press('#join');await expect(page.locator('#linkList')).toContainText('Unione rigida')
  await press('#step');await expect(page.getByRole('button',{name:'Scollega'})).toBeDisabled()
  await press('#reset');await press('[data-tab="objects"]');await press('#delete')
  await expect(page.locator('#feedback')).toContainText('Scollega')
  await press('[data-tab="links"]');await press('#linkList button')
  await expect(page.locator('#linkList')).toBeEmpty()
})

test('S3 scavo e deposito dalla vista, roccia rigida',async({page},info)=>{
  await page.goto('http://127.0.0.1:4184/from-zero/')
  const press=async(id:string)=>{const b=page.locator(id);if(info.project.name==='touch') await b.tap();else await b.click()}
  await press('[data-tab="earth"]');await press('#earthPick')
  const canvas=page.locator('#world'),bounds=(await canvas.boundingBox())!,position={x:bounds.width*.60,y:bounds.height*.44}
  if(info.project.name==='touch') await canvas.tap({position});else await canvas.click({position})
  await expect(page.locator('#feedback')).toContainText('Centro scelto')
  await press('#earthApply');await expect(page.locator('#feedback')).toContainText('Terra trasferita')
  const stock=await page.locator('#earthStock').textContent()
  await page.locator('#earthTool').selectOption('fill');await press('#earthApply')
  await expect(page.locator('#earthStock')).not.toHaveText(stock!)
  await page.locator('#groundKind').selectOption('rock');await page.locator('#earthTool').selectOption('dig');await press('#earthApply')
  await expect(page.locator('#feedback')).toContainText('roccia')
})
