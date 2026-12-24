import type {
  Filter,
  FilterCollection,
  FilterType,
  StoredState,
  ThemeMode
} from "../types/filter"
import { parseCollectionsJson } from "./collection-json"
import {
  createFilter,
  filterKey,
  MAX_COLLECTION_NAME_LENGTH,
  normalizeFilterValue
} from "./filters"
import {
  maximumSessionMinutes,
  minimumBreakSession,
  minimumSessionMinutes
} from "./session"
import {
  addPlaybackInterval,
  localDay,
  retainStatistics,
  settleStudyTime,
  weekDays
} from "./statistics"
import { openStatistics, sealStatistics } from "./statistics-vault"

const STORAGE_KEY = "distrautState"

async function storedValue(): Promise<unknown> {
  return (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY]
}

type ReadOptions = { omitStatistics?: boolean }

function decodeState(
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

async function persist(state: StoredState) {
  const next = retainStatistics(state)
  const { statistics, ...rest } = next
  const value = statistics
    ? { ...rest, protectedStatistics: await sealStatistics(statistics) }
    : rest
  await chrome.storage.local.set({ [STORAGE_KEY]: value })
  return next
}

export function maintainStatistics() {
  return navigator.locks.request(STORAGE_KEY, async () => {
    const raw = await storedValue()
    const saved = await decodeState(raw)
    if (!saved.statistics) return
    const next = retainStatistics(saved)
    if (
      next !== saved ||
      (raw && typeof raw === "object" && "statistics" in raw)
    )
      await persist(next)
  })
}

export function clearStatistics() {
  return navigator.locks.request(STORAGE_KEY, async () => {
    const state = await decodeState(await storedValue(), {
      omitStatistics: true
    })
    const session = state.session
    if (session) {
      state.session = {
        ...session,
        accountedThrough: Math.min(
          session.endsAt,
          Math.max(session.startedAt, Date.now())
        )
      }
    }
    if (state.privacy?.statisticsId)
      state.privacy = { statisticsId: crypto.randomUUID() }
    return persist(state)
  })
}

function parseStoredState(stored: unknown): StoredState {
  if (stored === undefined) {
    return { schemaVersion: 1, enabled: true, filters: [] }
  }

  if (
    typeof stored !== "object" ||
    stored === null ||
    !("schemaVersion" in stored) ||
    stored.schemaVersion !== 1 ||
    !("enabled" in stored) ||
    typeof stored.enabled !== "boolean" ||
    ("hideShorts" in stored && typeof stored.hideShorts !== "boolean") ||
    ("hideSuggested" in stored && typeof stored.hideSuggested !== "boolean") ||
    ("sessionSounds" in stored && typeof stored.sessionSounds !== "boolean") ||
    ("pauseVideo" in stored && typeof stored.pauseVideo !== "boolean") ||
    ("theme" in stored &&
      stored.theme !== "light" &&
      stored.theme !== "dark") ||
    !("filters" in stored) ||
    !Array.isArray(stored.filters) ||
    !stored.filters.every(isFilter) ||
    ("collections" in stored &&
      (!Array.isArray(stored.collections) ||
        !stored.collections.every(isCollection)))
  ) {
    throw new Error("Los filtros guardados tienen un formato no compatible.")
  }

  const state = stored as StoredState
  if (state.privacy !== undefined) {
    const id = state.privacy?.statisticsId
    if (id !== null && (typeof id !== "string" || !id.trim()))
      throw new Error("La preferencia de privacidad no es válida.")
  }
  if (state.statistics !== undefined) {
    const stats = state.statistics
    const count = (n: unknown) =>
      typeof n === "number" && Number.isSafeInteger(n) && n >= 0
    const dayKey = (value: unknown) =>
      typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    if (
      !stats ||
      typeof stats !== "object" ||
      !count(stats.videos) ||
      !count(stats.shorts) ||
      !stats.studyByDay ||
      typeof stats.studyByDay !== "object" ||
      Array.isArray(stats.studyByDay) ||
      !Object.entries(stats.studyByDay).every(
        ([day, duration]) => dayKey(day) && count(duration)
      ) ||
      (stats.playbackByDay !== undefined &&
        (!stats.playbackByDay ||
          typeof stats.playbackByDay !== "object" ||
          Array.isArray(stats.playbackByDay) ||
          !Object.entries(stats.playbackByDay).every(
            ([day, duration]) => dayKey(day) && count(duration)
          ))) ||
      (stats.hidden !== undefined &&
        (!stats.hidden ||
          typeof stats.hidden !== "object" ||
          !dayKey(stats.hidden.firstDay) ||
          !stats.hidden.byWeek ||
          typeof stats.hidden.byWeek !== "object" ||
          Array.isArray(stats.hidden.byWeek) ||
          !Object.entries(stats.hidden.byWeek).every(
            ([week, totals]) =>
              dayKey(week) &&
              totals &&
              count(totals.videos) &&
              count(totals.shorts)
          )))
    )
      throw new Error(
        "Las estadísticas guardadas tienen un formato no compatible."
      )
  }
  if (state.session !== undefined) {
    const session = state.session
    if (
      typeof session !== "object" ||
      session === null ||
      !Number.isFinite(session.startedAt) ||
      !Number.isFinite(session.endsAt) ||
      (session.accountedThrough !== undefined &&
        (!Number.isFinite(session.accountedThrough) ||
          session.accountedThrough < session.startedAt ||
          session.accountedThrough > session.endsAt)) ||
      session.endsAt <= session.startedAt ||
      (session.schedule !== undefined && session.schedule !== "distributed") ||
      (session.schedule === "distributed" &&
        (!Number.isInteger((session.endsAt - session.startedAt) / 60000) ||
          session.endsAt - session.startedAt > 240 * 60000)) ||
      session.endsAt - session.startedAt >
        (session.breaks ? 275 : 240) * 60000 ||
      (session.breaks !== undefined && typeof session.breaks !== "boolean") ||
      (session.pausedAt !== undefined &&
        (!Number.isFinite(session.pausedAt) ||
          session.pausedAt < session.startedAt ||
          session.pausedAt >= session.endsAt))
    )
      throw new Error("La sesión guardada tiene un formato no compatible.")
  }
  const ids = new Set(state.collections?.map((group) => group.id))
  if (
    ids.size !== (state.collections?.length ?? 0) ||
    state.filters.some(
      (filter) =>
        filter.collectionId !== undefined && !ids.has(filter.collectionId)
    )
  )
    throw new Error("Los filtros guardados tienen una colección no compatible.")
  return state
}

function isCollection(value: unknown): value is FilterCollection {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    !!value.id &&
    "name" in value &&
    typeof value.name === "string" &&
    !!value.name.trim() &&
    "enabled" in value &&
    typeof value.enabled === "boolean" &&
    (!("createdFrom" in value) ||
      value.createdFrom === "keyword" ||
      value.createdFrom === "channel")
  )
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

function isFilter(value: unknown): value is Filter {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "type" in value &&
    (value.type === "keyword" || value.type === "channel") &&
    "value" in value &&
    typeof value.value === "string" &&
    (!("collectionId" in value) || typeof value.collectionId === "string") &&
    "enabled" in value &&
    typeof value.enabled === "boolean"
  )
}

function updateState(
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


function updatePreferences(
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

export async function addFilter(
  type: FilterType,
  value: string,
  collectionId?: string
): Promise<StoredState> {
  return updatePreferences((state) => {
    if (collectionId !== undefined) requireCollection(state, collectionId)
    const filter = createFilter(
      type,
      value,
      state.filters.filter((f) => f.collectionId === collectionId)
    )
    if (collectionId !== undefined) filter.collectionId = collectionId
    return { ...state, filters: [...state.filters, filter] }
  })
}

export async function setFilterEnabled(
  id: string,
  enabled: boolean
): Promise<StoredState> {
  return updatePreferences((state) => {
    if (!state.filters.some((filter) => filter.id === id)) {
      throw new Error("No se encontró el filtro.")
    }
    return {
      ...state,
      filters: state.filters.map((filter) =>
        filter.id === id ? { ...filter, enabled } : filter
      )
    }
  })
}

export async function removeFilter(id: string): Promise<StoredState> {
  return updatePreferences((state) => {
    if (!state.filters.some((filter) => filter.id === id)) {
      throw new Error("No se encontró el filtro.")
    }
    return {
      ...state,
      filters: state.filters.filter((filter) => filter.id !== id)
    }
  })
}

export async function setFilteringEnabled(
  enabled: boolean
): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, enabled }))
}

export function setShortsHidden(hideShorts: boolean): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, hideShorts }))
}

export function setSuggestedHidden(
  hideSuggested: boolean
): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, hideSuggested }))
}

export function activateDistraut() {
  return updateState((state) =>
    state.privacy ? state : { ...state, privacy: { statisticsId: null } }
  )
}

export function setStatisticsEnabled(measure: boolean, now = Date.now()) {
  return updateState((state) => {
    if (!state.privacy) throw new Error("Primero activa Distraut en Sesión.")
    if (Boolean(state.privacy.statisticsId) === measure) return state
    const privacy = { statisticsId: measure ? crypto.randomUUID() : null }
    if (!measure) return { ...state, privacy }

    const statistics = state.statistics ?? {
      videos: 0,
      shorts: 0,
      studyByDay: {}
    }
    const session = state.session
    return {
      ...state,
      privacy,
      ...(session && {
        session: {
          ...session,
          accountedThrough: Math.min(
            session.endsAt,
            Math.max(session.startedAt, now)
          )
        }
      }),
      statistics: {
        ...statistics,
        hidden: statistics.hidden ?? { firstDay: localDay(now), byWeek: {} }
      }
    }
  })
}

export function recordHiddenCounts(
  statisticsId: string,
  videos: number,
  shorts: number,
  now = Date.now()
) {
  if (
    !statisticsId ||
    ![videos, shorts].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
    return Promise.reject(new Error("Recuento de ocultaciones inválido."))
  const week = weekDays(now)[0]
  const day = localDay(now)
  return updateState((state) => {
    const statistics = state.statistics ?? {
      videos: 0,
      shorts: 0,
      studyByDay: {}
    }
    const hidden = statistics.hidden
    const previous = hidden?.byWeek[week]
    const totals = {
      videos: (previous?.videos ?? 0) + videos,
      shorts: (previous?.shorts ?? 0) + shorts
    }
    if (
      !Number.isSafeInteger(totals.videos) ||
      !Number.isSafeInteger(totals.shorts)
    )
      throw new Error("Se alcanzó el límite del contador.")
    return {
      ...state,
      statistics: {
        ...statistics,
        hidden: {
          firstDay: hidden && hidden.firstDay < day ? hidden.firstDay : day,
          byWeek: { ...hidden?.byWeek, [week]: totals }
        }
      }
    }
  }, statisticsId)
}

export function recordPlayback(
  statisticsId: string,
  start: number,
  end: number
) {
  if (
    !statisticsId ||
    ![start, end].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    end <= start ||
    end - start > 86400000 ||
    end > Date.now() + 60000
  )
    return Promise.reject(new Error("Intervalo de reproducción inválido."))
  return updateState((state) => {
    const statistics = state.statistics ?? {
      videos: 0,
      shorts: 0,
      studyByDay: {}
    }
    return {
      ...state,
      statistics: {
        ...statistics,
        playbackByDay: addPlaybackInterval(
          statistics.playbackByDay ?? {},
          start,
          end
        )
      }
    }
  }, statisticsId)
}

export function setSessionSounds(sessionSounds: boolean) {
  return updatePreferences((state) => ({ ...state, sessionSounds }))
}

export function setPauseVideo(pauseVideo: boolean) {
  return updatePreferences((state) => ({ ...state, pauseVideo }))
}

export function setTheme(theme?: ThemeMode) {
  if (theme !== undefined && theme !== "light" && theme !== "dark")
    return Promise.reject(new Error("El tema elegido no es compatible."))
  return updatePreferences(({ theme: _, ...state }) =>
    theme === undefined ? state : { ...state, theme }
  )
}

export function startStudySession(minutes: number, breaks = false) {
  if (
    !Number.isInteger(minutes) ||
    minutes < minimumSessionMinutes ||
    minutes > maximumSessionMinutes
  )
    return Promise.reject(
      new Error(
        `Elige una duración de ${minimumSessionMinutes} a ${maximumSessionMinutes} minutos.`
      )
    )
  return updateState((state) => {
    const startedAt = Date.now()
    return {
      ...state,
      enabled: true,
      session: {
        startedAt,
        endsAt: startedAt + minutes * 60000,
        breaks: breaks && minutes >= minimumBreakSession,
        schedule: "distributed"
      }
    }
  })
}

export function setStudySessionPaused(paused: boolean) {
  return updateState((state) => {
    const session = state.session
    const now = Date.now()
    if (!session || (session.pausedAt ?? now) >= session.endsAt)
      throw new Error("No hay una sesión en curso.")
    if (paused) {
      return {
        ...state,
        session: { ...session, pausedAt: session.pausedAt ?? now }
      }
    }
    if (session.pausedAt === undefined) return state
    const shift = now - session.pausedAt
    const { pausedAt, ...running } = session
    return {
      ...state,
      session: {
        ...running,
        accountedThrough: now,
        startedAt: session.startedAt + shift,
        endsAt: session.endsAt + shift
      }
    }
  })
}

export function endStudySession() {
  return updateState(({ session, ...state }) => ({ ...state, enabled: false }))
}

export function startUntimedFiltering() {
  return updateState(({ session, ...state }) => ({ ...state, enabled: true }))
}

function requireCollection(state: StoredState, id: string) {
  const group = state.collections?.find((group) => group.id === id)
  if (!group) throw new Error("No se encontró la colección.")
  return group
}

// Un ID sin origen representa un filtro individual.
type FilterSelection = readonly (string | Pick<Filter, "id" | "collectionId">)[]

function assignFilters(
  state: StoredState,
  selection: FilterSelection,
  group?: FilterCollection
) {
  const selected = new Map<string, string | undefined>()
  for (const entry of selection) {
    if (typeof entry === "string") selected.set(entry, undefined)
    else selected.set(entry.id, entry.collectionId)
  }
  const rules = state.filters.filter((rule) => selected.has(rule.id))
  if (
    !selected.size ||
    rules.length !== selected.size ||
    rules.some((rule) => rule.collectionId !== selected.get(rule.id))
  )
    throw new Error("La selección cambió. Revisa los filtros seleccionados.")

  const existing = new Set(
    state.filters
      .filter((rule) => rule.collectionId === group?.id)
      .map(filterKey)
  )
  for (const rule of rules) {
    if (rule.collectionId === group?.id) continue
    const key = filterKey(rule)
    if (existing.has(key))
      throw new Error(
        `El filtro «${rule.value}» ya existe en el destino o se repite en la selección. Revisa la selección para moverla a «${group?.name ?? "Individuales"}».`
      )
    existing.add(key)
  }
  return {
    ...state,
    filters: state.filters.map((rule) => {
      if (!selected.has(rule.id) || rule.collectionId === group?.id) return rule
      if (group) return { ...rule, collectionId: group.id }
      const { collectionId, ...individual } = rule
      return individual
    })
  }
}

export function moveFiltersToCollection(
  selection: FilterSelection,
  groupId?: string
) {
  return updatePreferences((state) =>
    assignFilters(
      state,
      selection,
      groupId === undefined ? undefined : requireCollection(state, groupId)
    )
  )
}

function createCollection(
  state: StoredState,
  name: string,
  createdFrom?: FilterType
): FilterCollection {
  if (
    createdFrom !== undefined &&
    createdFrom !== "keyword" &&
    createdFrom !== "channel"
  )
    throw new Error("El origen de la colección no es compatible.")
  const groups = state.collections ?? []
  const normalized = normalizeFilterValue(name)
  if (!normalized) throw new Error("Escribe un nombre para la colección.")
  if (name.trim().length > MAX_COLLECTION_NAME_LENGTH)
    throw new Error(
      `El nombre de la colección admite hasta ${MAX_COLLECTION_NAME_LENGTH} caracteres.`
    )
  if (groups.some((group) => normalizeFilterValue(group.name) === normalized))
    throw new Error(`Ya existe una colección con el nombre «${name.trim()}».`)
  const group: FilterCollection = {
    id: crypto.randomUUID(),
    name: name.trim(),
    enabled: true
  }
  if (createdFrom !== undefined) group.createdFrom = createdFrom
  return group
}

export function addCollection(
  name: string,
  selection?: FilterSelection,
  createdFrom?: FilterType
) {
  return updatePreferences((state) => {
    const group = createCollection(state, name, createdFrom)
    const next = {
      ...state,
      collections: [...(state.collections ?? []), group]
    }
    return selection ? assignFilters(next, selection, group) : next
  })
}

export async function importCollectionJson(text: string) {
  const drafts = parseCollectionsJson(text)
  return updatePreferences((state) => {
    const next = {
      ...state,
      collections: [...(state.collections ?? [])],
      filters: [...state.filters]
    }
    for (const draft of drafts) {
      const group = createCollection(next, draft.name, draft.createdFrom)
      group.enabled = draft.enabled ?? true
      next.collections.push(group)
      for (const rule of draft.filters)
        next.filters.push({
          ...rule,
          id: crypto.randomUUID(),
          collectionId: group.id
        })
    }
    return next
  })
}

export async function saveFeedSuggestions(
  suggestions: readonly Pick<Filter, "type" | "value">[],
  destination: { id: string } | { name: string }
) {
  let added = 0
  await updatePreferences((state) => {
    const existing = new Set(state.filters.map(filterKey))
    const newRules: Filter[] = []
    for (const suggestion of suggestions) {
      const key = filterKey(suggestion)
      if (existing.has(key)) continue
      newRules.push(createFilter(suggestion.type, suggestion.value, []))
      existing.add(key)
    }
    if (!newRules.length)
      throw new Error("Los filtros seleccionados ya están guardados.")

    const group =
      "id" in destination
        ? requireCollection(state, destination.id)
        : createCollection(state, destination.name)
    added = newRules.length
    return {
      ...state,
      collections:
        "id" in destination
          ? state.collections
          : [...(state.collections ?? []), group],
      filters: [
        ...state.filters,
        ...newRules.map((rule) => ({ ...rule, collectionId: group.id }))
      ]
    }
  })
  return added
}

export function swapCollections(sourceId: string, targetId: string) {
  return updatePreferences((state) => {
    const source = requireCollection(state, sourceId)
    const target = requireCollection(state, targetId)
    const collections = [...state.collections!]
    const from = collections.indexOf(source)
    const to = collections.indexOf(target)
    collections[from] = target
    collections[to] = source
    return { ...state, collections }
  })
}

export function setCollectionEnabled(id: string, enabled: boolean) {
  return updatePreferences((state) => {
    requireCollection(state, id)
    return {
      ...state,
      collections: state.collections!.map((group) =>
        group.id === id ? { ...group, enabled } : group
      )
    }
  })
}

export function removeCollection(id: string, { onlyIfEmpty = false } = {}) {
  return updatePreferences((state) => {
    requireCollection(state, id)
    if (
      onlyIfEmpty &&
      state.filters.some((filter) => filter.collectionId === id)
    )
      throw new Error(
        "La colección ya tiene filtros. Revisa su contenido antes de eliminarla."
      )
    return {
      ...state,
      collections: state.collections!.filter((group) => group.id !== id),
      filters: state.filters.filter((filter) => filter.collectionId !== id)
    }
  })
}
