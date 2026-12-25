import type { Filter, FilterCollection, StoredState } from "../../types/filter"
import { isSessionLength, isSessionPace } from "../session"

export function parseStoredState(stored: unknown): StoredState {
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
  if (
    state.pomodoro !== undefined &&
    (!isSessionPace(state.pomodoro) || !isSessionLength(state.pomodoro.minutes))
  )
    throw new Error("Los tiempos guardados del pomodoro no son válidos.")
  if (state.statistics !== undefined) {
    const stats = state.statistics
    const count = (n: unknown) =>
      typeof n === "number" && Number.isSafeInteger(n) && n >= 0
    const dayKey = (value: unknown) =>
      typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    if (
      !stats ||
      typeof stats !== "object" ||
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
      !Number.isInteger((session.endsAt - session.startedAt) / 60000) ||
      session.endsAt - session.startedAt > 240 * 60000 ||
      (session.breaks !== undefined && typeof session.breaks !== "boolean") ||
      (session.pace !== undefined && !isSessionPace(session.pace)) ||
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
