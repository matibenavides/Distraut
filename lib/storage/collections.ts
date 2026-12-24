import type {
  Filter,
  FilterCollection,
  FilterType,
  StoredState
} from "../../types/filter"
import { parseCollectionsJson } from "../collection-json"
import {
  createFilter,
  filterKey,
  MAX_COLLECTION_NAME_LENGTH,
  normalizeFilterValue
} from "../filters"
import {
  assignFilters,
  requireCollection,
  type FilterSelection
} from "./filters"
import { updatePreferences } from "./state"

function validCollectionName(
  name: string,
  others: readonly FilterCollection[]
): string {
  const normalized = normalizeFilterValue(name)
  if (!normalized) throw new Error("Escribe un nombre para la colección.")
  if (name.trim().length > MAX_COLLECTION_NAME_LENGTH)
    throw new Error(
      `El nombre de la colección admite hasta ${MAX_COLLECTION_NAME_LENGTH} caracteres.`
    )
  if (others.some((group) => normalizeFilterValue(group.name) === normalized))
    throw new Error(`Ya existe una colección con el nombre «${name.trim()}».`)
  return name.trim()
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
  const group: FilterCollection = {
    id: crypto.randomUUID(),
    name: validCollectionName(name, state.collections ?? []),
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

export function renameCollection(id: string, name: string) {
  return updatePreferences((state) => {
    requireCollection(state, id)
    const collections = state.collections!
    const next = validCollectionName(
      name,
      collections.filter((group) => group.id !== id)
    )
    return {
      ...state,
      collections: collections.map((group) =>
        group.id === id ? { ...group, name: next } : group
      )
    }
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
