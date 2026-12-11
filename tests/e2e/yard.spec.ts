import { expect, test } from '@playwright/test'

test('cantiere, comando locale, orologio e reset della build', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  const touch = info.project.name === 'touch'
  const press = async (id: string) => {
    const b = page.locator('#'+id)
    if (touch) await b.tap()
    else await b.click()
  }
  if (touch) await page.setViewportSize({ width: 820, height: 393 })
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=monolite')
  await expect(page.getByRole('heading', { name: 'Metti in piedi il monolite' })).toBeVisible()
  await expect(page.locator('#piece option')).toHaveCount(19)
  await expect(page.locator('#mass')).toHaveText('1000,0 kg')
  await page.locator('#piece').selectOption('palo-1')
  // In the initial camera view this point lies on the upper face of the stone.
  const canvas = page.locator('#world')
  const bounds = (await canvas.boundingBox())!
  const point = { x: bounds.width/2 - 0.135*bounds.height, y: bounds.height*0.49 }
  if (touch) await canvas.tap({ position: point })
  else await canvas.click({ position: point })
  await expect(page.locator('#piece')).toHaveValue('monolite')
  await page.locator('#piece').selectOption('palo-1')
  await press('push')
  await expect(page.getByRole('status')).toContainText('pronto')
  await expect(page.locator('time')).toHaveText('0,000 s')
  await press('step')
  await expect(page.locator('time')).toHaveText('0,017 s')
  await expect(page.locator('#velocity')).not.toHaveText('0,00 m/s')
  await expect(page.locator('#weight')).toContainText('Spinta 180 N')
  await page.locator('#vectors').uncheck()
  await expect(page.locator('#weight')).toBeHidden()
  await page.locator('#speed').selectOption('2')
  await press('play')
  await expect(page.locator('time')).not.toHaveText('0,017 s')
  await press('play')
  const paused = await page.locator('time').textContent()
  await page.waitForTimeout(140)
  await expect(page.locator('time')).toHaveText(paused!)
  await page.locator('#piece').selectOption('palo-8')
  await press('push')
  await expect(page.getByRole('status')).toContainText('fuori portata')
  for (let i=0; i<3; i++) {
    await press('reset')
    await expect(page.locator('time')).toHaveText('0,000 s')
    await expect(page.locator('#piece')).toHaveValue('monolite')
    await expect(page.locator('#velocity')).toHaveText('0,00 m/s')
  }
  await press('home')
  expect(errors).toEqual([])
})

test('segnale di scheda nascosta sospende il tempo fisico', async ({ page }) => {
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=monolite')
  await page.getByRole('button', { name: 'Avvia' }).click()
  await expect(page.locator('time')).not.toHaveText('0,000 s')
  const stopped = await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    return document.querySelector('time')!.textContent!
  })
  await page.waitForTimeout(300)
  await expect(page.locator('time')).toHaveText(stopped)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('time')).not.toHaveText(stopped)
})

test('lega due superfici, recupera il taglio, giunta e ripristina la scorta', async ({page},info) => {
  const touch = info.project.name === 'touch'
  if (touch) await page.setViewportSize({width:820,height:393})
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=monolite')
  const press = async (label: string) => {
    const el = page.getByRole('button',{name:label,exact:true})
    if (touch) await el.tap()
    else await el.click()
  }
  await page.getByText('Corde e legature',{exact:true}).click()
  for (const id of ['palo-1','palo-2']) {
    await page.getByLabel('Oggetto selezionato').selectOption(id)
    await press('Punto superiore')
    await press('Aggiungi punto')
  }
  await page.getByLabel('Addetto al cordame').selectOption('1')
  await press('Assegna legatura')
  await expect(page.locator('#rope-stock')).toHaveText('80 m di corda')
  await press('Un passo')
  await expect(page.locator('#rope-stock')).toHaveText('80 m di corda')
  await page.locator('#speed').selectOption('2')
  await press('Avvia')
  await expect(page.getByLabel('Collegamenti attivi').locator('option')).toHaveText('Corda 1',{timeout:20000})
  await expect(page.locator('.reading')).toContainText('0 N /')
  await expect(page.locator('#rope-stock')).not.toHaveText('80 m di corda')
  await press(touch ? 'Taglia a metà' : 'Slega')
  await expect(page.locator('#rope-stock')).toHaveText('80 m di corda',{timeout:15000})
  await press('Giunta spezzoni')
  await expect(page.locator('#rope-stock')).toHaveText('79,64 m di corda',{timeout:15000})
  await press('Ricomincia')
  await expect(page.locator('#rope-stock')).toHaveText('80 m di corda')
  await expect(page.locator('.stock')).toContainText('1 spezzone')
})

test('scava dalla build, sospende il lavoro e ripristina la terra',async({page},info)=>{
  if (info.project.name==='touch') await page.setViewportSize({width:820,height:393})
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=monolite')
  const press=async(name:string)=>{
    const button=page.getByRole('button',{name,exact:true})
    if (info.project.name==='touch') await button.tap()
    else await button.click()
  }
  await page.getByText('Lavori di terra',{exact:true}).click()
  await page.getByLabel('Lavoratore',{exact:true}).selectOption('3')
  await page.getByLabel('X (m)',{exact:true}).fill('0.75')
  await page.getByLabel('Z (m)',{exact:true}).fill('1.75')
  await press('Assegna lavoro')
  await expect(page.locator('.carried')).toContainText('0,00 / 18 kg')
  await press('Avvia')
  await expect(page.locator('.carried')).not.toContainText('0,00 / 18 kg')
  await press('Pausa')
  const load=await page.locator('.carried').textContent()
  await page.waitForTimeout(180)
  await expect(page.locator('.carried')).toHaveText(load!)
  await press('Interrompi')
  await press('Ricomincia')
  await expect(page.locator('.carried')).toContainText('0,00 / 18 kg')
  await expect(page.locator('.earth-reading')).toContainText('Quota 0,000 m')
})

test('assegna due operai in pausa e ne ferma uno solo',async({page},info)=>{
  if (info.project.name==='touch') await page.setViewportSize({width:820,height:393})
  await page.goto('http://127.0.0.1:4184/from-zero/?laboratorio=monolite')
  const press=async(label:string)=>{
    const target=page.getByRole('button',{name:label,exact:true})
    if (info.project.name==='touch') await target.tap()
    else await target.click()
  }
  await page.getByText('Squadra',{exact:true}).click()
  const roster=page.getByRole('group',{name:'Seleziona un operaio'})
  await expect(roster.getByRole('button')).toHaveCount(4)
  await press('Punto vicino all’operaio')
  await press('Assegna compito')
  await press('Operaio 4')
  await page.getByLabel('Compito',{exact:true}).selectOption('carry')
  await page.getByLabel('X destinazione (m)').fill('1.5')
  await page.getByLabel('Z destinazione (m)').fill('1.55')
  await press('Assegna compito')
  await expect(roster).toContainText('Operaio 1 · Spinta')
  await expect(roster).toContainText('Operaio 4 · Cammino')
  await expect(page.locator('time')).toHaveText('0,000 s')
  await press('Un passo')
  await expect(page.locator('.crew-reading')).not.toContainText('Forza 0 N')
  await press('Ferma operaio')
  await press('Un passo')
  await expect(roster).toContainText('Operaio 4 · A riposo')
  await expect(roster).toContainText('Operaio 1 · Spinta')
  await press('Ricomincia')
  await expect(roster.getByRole('button').filter({hasText:'Disponibile'})).toHaveCount(4)
})
