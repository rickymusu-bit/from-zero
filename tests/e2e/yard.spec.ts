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
  await page.goto('http://127.0.0.1:4184/from-zero/')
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
  await page.goto('http://127.0.0.1:4184/from-zero/')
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
