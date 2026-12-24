import { localDay } from "../statistics"
import {
  decodeState,
  persist,
  STORAGE_KEY,
  storedValue,
  updateState
} from "./state"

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
