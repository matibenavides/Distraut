import type {
  Filter,
  FilterCollection,
  FilterType,
  StoredState
} from "../../types/filter"
import { createFilter, filterKey } from "../filters"
import { updatePreferences } from "./state"

export function requireCollection(state: StoredState, id: string) {
  const group = state.collections?.find((group) => group.id === id)
  if (!group) throw new Error("No se encontró la colección.")
  return group
}

// Un ID sin origen representa un filtro individual.
export type FilterSelection = readonly (
  | string
  | Pick<Filter, "id" | "collectionId">
)[]

export function assignFilters(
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
