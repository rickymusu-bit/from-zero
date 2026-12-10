import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { longBridge, millParts, waterParts } from '../fixtures'
import type { Parts } from '../fixtures'

function useControls(page: Page, touch: boolean) {
  function press(locator: Locator) { return touch ? locator.tap() : locator.click() }
  function command(name: string) { return press(page.getByRole('button', { name, exact: true })) }
  async function assemble(parts: Parts) {
    for (const [port, part] of parts) {
      await page.getByLabel('Ancoraggio').selectOption(port)
      if ((await page.getByLabel('Ancoraggio').locator('option:checked').innerText()).includes('occupato')) continue
      await page.getByLabel('Componente').selectOption(part)
      await page.getByLabel('Ancoraggio').selectOption(port)
      await command('Posa e aggancia')
    }
  }
  return { command, assemble }
}

test('dalla prima misura al mulino operativo e alla ricarica del salvataggio', async ({ page }, info) => {
  test.setTimeout(180_000)
  const touch = info.project.name === 'touch'
  if (touch) await page.setViewportSize({ width: 820, height: 393 })
  const { command, assemble } = useControls(page, touch)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('http://127.0.0.1:4174/from-zero/')
  await expect(page.getByRole('button', { name: 'Entra nel laboratorio' })).toBeEnabled({ timeout: 20_000 })
  await page.screenshot({ path: info.outputPath('villaggio.png') })

  await command('Entra nel laboratorio')
  await assemble([['pivot', 'pivot'], ['arm-left-4', 'weight-10'], ['arm-right-8', 'weight-5']])
  await command('Avvia collaudo')
  await expect(page.getByRole('button', { name: 'Continua la misura' })).toBeVisible({ timeout: 25_000 })
  await command('Continua la misura')
  await assemble([['arm-right-6', 'weight-5']])
  await command('Avvia collaudo')
  await page.getByLabel('Stima della massa (kg)').fill('7.5', { timeout: 25_000 })
  await command('Verifica stima')
  await command('Continua la misura')
  await assemble([['arm-right-6', 'weight-8']])
  await command('Avvia collaudo')
  await page.getByLabel('Stima della massa (kg)').fill('12', { timeout: 25_000 })
  await command('Verifica stima')
  await command('Installa nel villaggio')

  await command('Entra nel laboratorio')
  await assemble([['lever', 'lever-2'], ['cart', 'cart'], ['hinge', 'hinge'], ['cradle', 'cradle']])
  await command('Avvia collaudo')
  await command('Solleva')
  await expect(page.getByRole('region', { name: 'Banco di progettazione' }).locator('.feedback')).toContainText('Culla bloccata', { timeout: 25_000 })
  await command('Avanza')
  const fps = await page.evaluate(() => new Promise<number>(resolve => {
    let count = 0
    const start = performance.now()
    const frame = (timestamp: number) => {
      count++
      if (timestamp - start >= 1800) resolve((count - 1) * 1000 / (timestamp - start))
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }))
  await info.attach('fps-culla-chromium-swiftshader', { body: `${fps.toFixed(1)} fps`, contentType: 'text/plain' })
  await expect(page.getByRole('button', { name: 'Installa nel villaggio' })).toBeVisible({ timeout: 25_000 })
  await command('Installa nel villaggio')

  await command('Entra nel laboratorio')
  await assemble(longBridge)
  await command('Salva')
  await command('Avvia collaudo')
  await expect(page.getByRole('button', { name: 'Installa nel villaggio' })).toBeVisible({ timeout: 35_000 })
  await page.screenshot({ path: info.outputPath('ponte.png') })
  await command('Installa nel villaggio')

  await command('Entra nel laboratorio')
  await assemble(waterParts())
  await command('Avvia collaudo')
  await expect(page.getByRole('button', { name: 'Installa nel villaggio' })).toBeVisible({ timeout: 32_000 })
  await command('Installa nel villaggio')

  await command('Entra nel laboratorio')
  await assemble(millParts(2))
  await command('Avvia collaudo')
  await expect(page.getByRole('button', { name: 'Installa nel villaggio' })).toBeVisible({ timeout: 32_000 })
  await page.screenshot({ path: info.outputPath('macina.png') })
  await command('Installa nel villaggio')
  await expect(page.getByRole('heading', { name: 'Il mulino è operativo' })).toBeVisible()
  await expect.poll(async () => page.evaluate(() => new Promise<number>((resolve, reject) => {
    const database = indexedDB.open('from-zero')
    database.onerror = () => reject(database.error)
    database.onsuccess = () => {
      const connection = database.result
      const request = connection.transaction('progress').objectStore('progress').get('current')
      request.onsuccess = () => { resolve(request.result?.completed.length ?? 0); connection.close() }
      request.onerror = () => { reject(request.error); connection.close() }
    }
  }))).toBe(5)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Il mulino è operativo' })).toBeVisible({ timeout: 20_000 })
  await command('Taccuino · 5/5')
  await expect(page.getByText('Operativa', { exact: true })).toHaveCount(5)
  await expect(page.getByRole('button', { name: 'Rigioca', exact: true })).toHaveCount(5)
  await command('Chiudi')
  await command('Apri il banco libero')
  await expect(page.getByRole('heading', { name: 'Banco libero' })).toBeVisible()
  await assemble([['cell-1', 'beam']])
  await command('Avvia collaudo')
  await command('Applica impulso')
  await expect(page.getByText('Velocità massima')).toBeVisible()
  expect(errors).toEqual([])
})

test('interazioni e pannello accessibili in verticale e in orizzontale', async ({ page }, info) => {
  const touch = info.project.name === 'touch'
  const { command } = useControls(page, touch)
  if (touch) await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('http://127.0.0.1:4173/')
  await expect(page.getByRole('button', { name: 'Entra nel laboratorio' })).toBeEnabled()
  await command('Entra nel laboratorio')
  const panel = page.getByRole('region', { name: 'Banco di progettazione' })
  await expect(panel).toBeVisible()
  await command('Manuale')
  await expect(page.getByRole('heading', { name: 'Manuale di campo' })).toBeVisible()
  await command('Chiudi')
  await page.screenshot({ path: info.outputPath('banco.png') })
  if (touch) await page.setViewportSize({ width: 740, height: 360 })
  await expect(panel).toBeVisible()
  await command('Avvia collaudo')
  await expect(page.getByRole('status')).toContainText('fulcro')
  const areas = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
    height: document.documentElement.scrollHeight,
    viewportHeight: innerHeight,
  }))
  expect(areas.width).toBeLessThanOrEqual(areas.viewport)
  expect(areas.height).toBeLessThanOrEqual(areas.viewportHeight)
})

test('movimento dal villaggio al laboratorio con tastiera o pad touch', async ({ page, context }, info) => {
  await page.goto('http://127.0.0.1:4173/')
  await expect(page.getByRole('button', { name: 'Entra nel laboratorio' })).toBeEnabled()
  const away = page.getByRole('button', { name: 'Raggiungi il laboratorio' })
  if (info.project.name === 'touch') {
    const device = await context.newCDPSession(page)
    async function hold(direction: string, result: Locator) {
      const area = await page.getByRole('button', { name: direction, exact: true }).boundingBox()
      if (!area) throw new Error('Direzione touch non visibile')
      await device.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: area.x + area.width / 2, y: area.y + area.height / 2 }],
      })
      try { await expect(result).toBeVisible({ timeout: 5000 }) }
      finally { await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
    }
    await hold('Indietro', away)
    const entrance = page.getByRole('button', { name: 'Entra nel laboratorio' })
    await hold('Avanti', entrance)
    await entrance.tap()
  } else {
    await page.keyboard.down('s')
    try { await expect(away).toBeVisible({ timeout: 5000 }) }
    finally { await page.keyboard.up('s') }
    await page.keyboard.down('w')
    try { await expect(page.getByRole('button', { name: 'Entra nel laboratorio' })).toBeEnabled({ timeout: 5000 }) }
    finally { await page.keyboard.up('w') }
    await page.keyboard.press('e')
  }
  await expect(page.getByRole('region', { name: 'Banco di progettazione' })).toBeVisible()
})
