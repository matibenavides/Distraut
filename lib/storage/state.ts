import type { StoredState } from "../../types/filter"
import { retainStatistics, settleStudyTime } from "../statistics"
import { openStatistics, sealStatistics } from "../statistics-vault"
import { parseStoredState } from "./schema"

export const STORAGE_KEY = "distrautState"

export async function storedValue(): Promise<unknown> {
  return (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY]
}

type ReadOptions = { omitStatistics?: boolean }

export function decodeState(
  raw: unknown,
  options: ReadOptions = {}
): StoredState | Promise<StoredState> {
  if (!raw || typeof raw !== "object") return parseStoredState(raw)
  const { statistics, protectedStatistics, ...rest } = raw as Record<
    string,
    unknown
  >
  if (options.omitStatistics) return parseStoredState(rest)
  if ("protectedStatistics" in raw) {
    return openStatistics(protectedStatistics).then((stats) =>
      parseStoredState({ ...rest, statistics: stats })
    )
  }
  return parseStoredState(raw)
}

export async function getStoredState(
  options?: ReadOptions
): Promise<StoredState> {
  return retainStatistics(await decodeState(await storedValue(), options))
}

export async function persist(state: StoredState) {
  const next = retainStatistics(state)
  const { statistics, ...rest } = next
  const value = statistics
    ? { ...rest, protectedStatistics: await sealStatistics(statistics) }
    : rest
  await chrome.storage.local.set({ [STORAGE_KEY]: value })
  return next
}

export function subscribeToStoredState(
  onChange: (state: StoredState) => void,
  onError: (error: Error) => void,
  options?: ReadOptions
): () => void {
  let revision = 0
  const listener = (
    changes: { [key: string]: chrome.storage.StorageChange },
    area: string
  ) => {
    if (area !== "local" || !(STORAGE_KEY in changes)) return

    const current = ++revision
    const receive = (state: StoredState) => {
      if (current === revision) onChange(retainStatistics(state))
    }
    const fail = (err: unknown) => {
      if (current === revision)
        onError(err instanceof Error ? err : new Error(String(err)))
    }
    try {
      const state = decodeState(changes[STORAGE_KEY].newValue, options)
      if (state instanceof Promise) state.then(receive, fail)
      else receive(state)
    } catch (err) {
      fail(err)
    }
  }

  chrome.storage.onChanged.addListener(listener)
  return () => {
    revision++
    chrome.storage.onChanged.removeListener(listener)
  }
}

export function updateState(
  change: (state: StoredState) => StoredState,
  statisticsId?: string
): Promise<StoredState> {
  return navigator.locks.request(STORAGE_KEY, async () => {
    const saved = await getStoredState()

    if (
      statisticsId !== undefined &&
      statisticsId !== saved.privacy?.statisticsId
    )
      return saved
    const state = change(settleStudyTime(saved))
    return persist(state)
  })
}

export function updatePreferences(
  change: (state: StoredState) => StoredState
): Promise<StoredState> {
  return navigator.locks.request(STORAGE_KEY, async () => {
    const raw = (await storedValue()) as Record<string, unknown> | undefined
    const unencrypted = raw?.statistics !== undefined
    const state = change(
      await decodeState(raw, { omitStatistics: !unencrypted })
    )
    if (unencrypted) return persist(state)
    const protectedStatistics = raw?.protectedStatistics
    await chrome.storage.local.set({
      [STORAGE_KEY]:
        protectedStatistics === undefined
          ? state
          : { ...state, protectedStatistics }
    })
    return state
  })
}
