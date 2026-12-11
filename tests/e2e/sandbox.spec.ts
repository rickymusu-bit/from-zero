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
