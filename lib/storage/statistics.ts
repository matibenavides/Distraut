import {
  addPlaybackInterval,
  localDay,
  retainStatistics,
  weekDays
} from "../statistics"
import {
  decodeState,
  persist,
  STORAGE_KEY,
  storedValue,
  updateState
} from "./state"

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
