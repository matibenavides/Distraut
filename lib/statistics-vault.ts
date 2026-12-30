import type { StoredState, UsageStatistics } from "../types/filter"

export class StatisticsReadError extends Error {
  // Resto del estado, que sigue disponible aunque fallen los totales.
  constructor(readonly state?: StoredState) {
    super(
      "No se pudieron abrir las estadísticas guardadas. Vuelve a intentarlo o elimina solo las estadísticas."
    )
  }
}

export const statisticsKey = {
  async get(create: boolean): Promise<CryptoKey> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("distraut-keys", 1)
      open.onupgradeneeded = () => open.result.createObjectStore("keys")
      open.onerror = () => reject(open.error)
      open.onsuccess = () => resolve(open.result)
    })
    try {
      const key = await new Promise<CryptoKey | undefined>(
        (resolve, reject) => {
          const request = db
            .transaction("keys")
            .objectStore("keys")
            .get("statistics")
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        }
      )
      if (key) return key
      if (!create) throw new StatisticsReadError()
      const fresh = await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      )
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("keys", "readwrite")
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        tx.objectStore("keys").add(fresh, "statistics")
      })
      return fresh
    } finally {
      db.close()
    }
  }
}

function encode(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function decode(data: string) {
  return Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
}

export async function sealStatistics(stats: UsageStatistics) {
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const key = await statisticsKey.get(true)
    const data = new TextEncoder().encode(JSON.stringify(stats))
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      data
    )
    return { iv: encode(iv), data: encode(new Uint8Array(encrypted)) }
  } catch {
    throw new Error(
      "No se pudieron proteger las estadísticas. Inténtalo de nuevo."
    )
  }
}

export async function openStatistics(value: unknown): Promise<unknown> {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      !("iv" in value) ||
      !("data" in value) ||
      typeof value.iv !== "string" ||
      typeof value.data !== "string"
    )
      throw new StatisticsReadError()
    const key = await statisticsKey.get(false)
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decode(value.iv) },
      key,
      decode(value.data)
    )
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    throw new StatisticsReadError()
  }
}
