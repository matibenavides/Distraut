import type {
  HiddenContent,
  HiddenCounts,
  StoredState,
  UsageStatistics
} from "../types/filter"
import { getSessionTiming } from "./session"

// El tiempo se consolida cada minuto (study-alarm.ts). Un hueco mayor significa
// que el equipo estuvo suspendido o Chrome cerrado, y el resto no se cuenta.
const maxStudyGap = 5 * 60000

export function settleStudyTime(
  state: StoredState,
  now = Date.now()
): StoredState {
  const session = state.session
  if (!state.privacy?.statisticsId || !session) return state
  let cursor = session.accountedThrough ?? session.startedAt
  const until = Math.min(now, session.pausedAt ?? now, session.endsAt)
  if (cursor >= until) return state
  const counted = Math.min(until, cursor + maxStudyGap)
  const statistics: UsageStatistics = {
    ...state.statistics,
    studyByDay: { ...state.statistics?.studyByDay }
  }
  const cutoff = statisticsCutoff(now)
  while (cursor < counted) {
    const date = new Date(cursor)
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    const midnight = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1
    ).getTime()
    const timing = getSessionTiming(
      { ...session, pausedAt: undefined },
      cursor
    )!
    const end = Math.min(counted, midnight, timing.nextBoundary)
    if (!timing.resting && day >= cutoff)
      statistics.studyByDay[day] =
        (statistics.studyByDay[day] ?? 0) + end - cursor
    cursor = end
  }
  return {
    ...state,
    statistics,
    session: { ...session, accountedThrough: until }
  }
}

export function localDay(time: number): string {
  const date = new Date(time)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export function statisticsCutoff(now: number): string {
  const day = new Date(now)
  const year = day.getFullYear() - 1
  const month = day.getMonth()
  const lastDay = new Date(day.getFullYear(), month + 1, 0).getDate()
  if (day.getDate() === lastDay)
    return localDay(new Date(year, month + 1, 1).getTime())
  return localDay(new Date(year, month, day.getDate() + 1).getTime())
}

export function retainStatistics(
  state: StoredState,
  now = Date.now()
): StoredState {
  const stats = state.statistics
  if (!stats) return state
  const cutoff = statisticsCutoff(now)
  const recent = <T>(entries: Record<string, T>) => {
    if (!Object.keys(entries).some((day) => day < cutoff)) return entries
    return Object.fromEntries(
      Object.entries(entries).filter(([day]) => day >= cutoff)
    )
  }
  const studyByDay = recent(stats.studyByDay)
  const playbackByDay = stats.playbackByDay && recent(stats.playbackByDay)
  const hidden = stats.hidden
  const byWeek = hidden && recent(hidden.byWeek)
  if (
    studyByDay === stats.studyByDay &&
    playbackByDay === stats.playbackByDay &&
    byWeek === hidden?.byWeek &&
    (!hidden || hidden.firstDay >= cutoff)
  )
    return state

  return {
    ...state,
    statistics: {
      studyByDay,
      ...(playbackByDay && { playbackByDay }),
      ...(hidden &&
        byWeek && {
          hidden: {
            firstDay: hidden.firstDay < cutoff ? cutoff : hidden.firstDay,
            byWeek
          }
        })
    }
  }
}

export function addPlaybackInterval(
  days: Record<string, number>,
  start: number,
  end: number
) {
  const result = { ...days }
  while (start < end) {
    const date = new Date(start)
    const next = Math.min(
      end,
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1
      ).getTime()
    )
    const day = localDay(start)
    const value = (result[day] ?? 0) + next - start
    if (!Number.isSafeInteger(value))
      throw new Error("Tiempo de reproducción fuera de rango.")
    result[day] = value
    start = next
  }
  return result
}

export function weekDays(anchor: number, offset = 0): string[] {
  const date = new Date(anchor)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + offset * 7)
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date)
    day.setDate(date.getDate() + index)
    return localDay(day.getTime())
  })
}

export function weeklyHiddenCounts(
  statistics: UsageStatistics,
  days: readonly string[]
): HiddenCounts | undefined {
  const hidden = statistics.hidden
  if (!hidden || days[6] < hidden.firstDay) return undefined
  return hidden.byWeek[days[0]] ?? { videos: 0, shorts: 0 }
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export function createStatisticsRecorder(
  write: (videos: number, shorts: number) => Promise<unknown>,
  skipInitial = false
) {
  const seen = new Set<string>()
  return async (items: HiddenContent[]) => {
    const fresh = items.filter((item) => {
      const key = `${item.kind}:${item.id}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (skipInitial) {
      // Seed the seen set after clearing totals without recounting the same cards.
      skipInitial = false
      return
    }
    if (!fresh.length) return
    try {
      await write(
        fresh.filter((item) => item.kind === "videos").length,
        fresh.filter((item) => item.kind === "shorts").length
      )
    } catch (error) {
      fresh.forEach((item) => seen.delete(`${item.kind}:${item.id}`))
      throw error
    }
  }
}
