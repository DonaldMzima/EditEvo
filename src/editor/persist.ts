// Local-only persistence in IndexedDB. Nothing leaves the browser.
import type { Asset } from './types'

type StoredAsset = Omit<Asset, 'url'> & { blob: Blob }
const DB = 'editevo'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('assets', { keyPath: 'id' })
      req.result.createObjectStore('kv')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store))
    req.onsuccess = () => resolve(req.result as T)
    req.onerror = () => reject(req.error)
  }).finally(() => db.close())
}

export const persist = {
  saveAsset: (a: Asset, blob: Blob) => {
    const meta: Partial<Asset> = { ...a }
    delete meta.url // object URLs die with the page
    return tx('assets', 'readwrite', (s) => s.put({ ...meta, blob } as StoredAsset))
  },
  deleteAsset: (id: string) => tx('assets', 'readwrite', (s) => s.delete(id)),
  loadAssets: () => tx<StoredAsset[]>('assets', 'readonly', (s) => s.getAll()),
  saveProject: (json: string) => tx('kv', 'readwrite', (s) => s.put(json, 'project')),
  loadProject: () => tx<string | undefined>('kv', 'readonly', (s) => s.get('project')),
  clear: async () => {
    await tx('assets', 'readwrite', (s) => s.clear())
    await tx('kv', 'readwrite', (s) => s.clear())
  },
}
