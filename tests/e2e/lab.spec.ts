import { expect, test } from '@playwright/test'

test('anteprima, aggancio, annulla e ripeti sul banco della bilancia', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/')
  await page.getByRole('button', { name: 'Entra nel laboratorio' }).click()
  await expect(page.getByRole('heading', { name: 'Costruisci una bilancia' })).toBeVisible()
  await page.getByRole('button', { name: 'Anteprima', exact: true }).click()
  await page.getByRole('button', { name: 'Avvia collaudo' }).click()
  await expect(page.getByRole('status')).toContainText('Aggancia tutti')
  await page.getByRole('button', { name: 'Aggancia', exact: true }).click()
  await page.getByRole('button', { name: 'Svuota banco' }).click()
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(page.getByRole('button', { name: 'Rimuovi' })).toBeEnabled()
  await page.getByRole('button', { name: 'Ripeti', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Rimuovi' })).toBeDisabled()
})
