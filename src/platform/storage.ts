// IndexedDB 저장. 실패하면 localStorage로 내려간다.
import type { GameState } from '../core/types.ts'

const DB = 'webnovel-tycoon'
const STORE = 'saves'
const KEY = 'slot1'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveGame(state: GameState | null): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      if (state) tx.objectStore(STORE).put(state, KEY)
      else tx.objectStore(STORE).delete(KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    if (state) localStorage.setItem(`${DB}:${KEY}`, JSON.stringify(state))
    else localStorage.removeItem(`${DB}:${KEY}`)
  }
}

export async function loadGame(): Promise<GameState | null> {
  try {
    const db = await openDb()
    const v = await new Promise<GameState | null>((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      req.onsuccess = () => resolve((req.result as GameState) ?? null)
      req.onerror = () => reject(req.error)
    })
    db.close()
    if (v) return v
  } catch {
    /* localStorage로 */
  }
  const raw = localStorage.getItem(`${DB}:${KEY}`)
  return raw ? (JSON.parse(raw) as GameState) : null
}
