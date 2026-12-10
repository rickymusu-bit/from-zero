import { expect, test } from '@playwright/test'

test('snapshot sconosciuto gestito e reset confermato', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/')
  await expect(page.getByRole('button', { name: 'Entra nel laboratorio' })).toBeEnabled()
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('from-zero')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('progress', 'readwrite')
      transaction.objectStore('progress').put({ version: 2028 }, 'current')
      transaction.oncomplete = () => { database.close(); resolve() }
      transaction.onerror = () => { database.close(); reject(transaction.error) }
    }
  }))
  await page.reload()
  await expect(page.getByText('Il salvataggio è incompatibile.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('button', { name: 'Cancella partita locale' }).click()
  await page.getByRole('button', { name: 'Annulla', exact: true }).click()
  await expect(page.getByText('Il salvataggio è incompatibile.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('button', { name: 'Cancella partita locale' }).click()
  await page.getByRole('button', { name: 'Cancella partita', exact: true }).click()
  await expect(page.getByText('Il salvataggio è incompatibile.', { exact: false })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Taccuino · 0/5' })).toBeVisible()
  await expect(page.getByText('Il salvataggio è incompatibile.', { exact: false })).toBeHidden()
})
