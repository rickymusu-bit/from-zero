import type { Board } from '../construction/blueprint'
import { newSnapshot, validateSnapshot } from './snapshot'
import type { ProjectKey, Snapshot } from './snapshot'

const DATABASE = 'from-zero'
const STORE = 'progress'
const KEY = 'current'

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Salvataggio aperto in un’altra scheda.'))
    request.onsuccess = () => resolve(request.result)
  })
}

async function transaction<T>(
  mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const task = database.transaction(STORE, mode)
      const request = operation(task.objectStore(STORE))
      task.oncomplete = () => resolve(request.result)
      task.onabort = task.onerror = () => reject(task.error ?? request.error)
    })
  } finally {
    database.close()
  }
}

export function localProgress(boardFor: (key: ProjectKey) => Board, notice: (message: string) => void) {
  let overwriteBlocked = false
  let queue: Promise<unknown> = Promise.resolve()
  return {
    async read() {
      try {
        const value: unknown = await transaction('readonly', store => store.get(KEY))
        if (value === undefined) return newSnapshot()
        if (validateSnapshot(value, boardFor)) return value
        overwriteBlocked = true
        notice('Il salvataggio è incompatibile. Puoi giocare in questa sessione o cancellare i dati dalle impostazioni.')
      } catch {
        notice('Salvataggio locale indisponibile. Puoi continuare in questa sessione.')
      }
      return newSnapshot()
    },
    save(snapshot: Snapshot) {
      if (overwriteBlocked) return queue
      const value = structuredClone(snapshot)
      queue = queue.then(() => transaction('readwrite', store => store.put(value, KEY))).catch(() => {
        notice('Scrittura del salvataggio non riuscita. I progressi restano disponibili in questa sessione.')
      })
      return queue
    },
    async reset() {
      await queue
      try {
        await transaction('readwrite', store => store.delete(KEY))
        overwriteBlocked = false
        return true
      } catch {
        notice('Impossibile cancellare il salvataggio locale.')
        return false
      }
    },
  }
}
