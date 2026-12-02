import type { StoredState } from "../types/filter"

const minute = 60000
export const minimumBreakSession = 30
export const maximumSessionMinutes = 240
export const breakMinutes = 5

export function focusPeriods(minutes: number, breaks: boolean): number[] {
  if (!breaks || minutes < minimumBreakSession) return [minutes]
  // One break from 30 min, two from 80, then another every 30 min.
  const breakCount = minutes < 80 ? 1 : 2 + Math.floor((minutes - 80) / 30)
  const count = breakCount + 1
  const focus = minutes - breakCount * breakMinutes
  const base = Math.floor(focus / count)
  if (count === 2 && base < 20) return [20, focus - 20]
  const extra = focus % count
  return Array.from(
    { length: count },
    (_, i) => base + Number(i >= count - extra)
  )
}

export const sessionPhaseLabels = {
  focus: "Concentración",
  break: "Descanso",
  paused: "En pausa",
  finished: "Sesión finalizada"
}

export function isConcentrating(
  session: StoredState["session"],
  now = Date.now()
): boolean {
  const timing = getSessionTiming(session, now)
  return !!timing && !timing.finished && !timing.paused && !timing.resting
}

export function getSessionTiming(
  session: StoredState["session"],
  now = Date.now()
) {
  if (!session) return undefined
  const clock = session.pausedAt ?? now
  const elapsed = Math.max(0, clock - session.startedAt)
  const duration = session.endsAt - session.startedAt
  const finished = clock >= session.endsAt
  const distributed = session.schedule === "distributed" && session.breaks
  const periods = distributed
    ? focusPeriods(duration / minute, true)
    : undefined
  // Older sessions used 30 min of focus followed by a 5 min break.
  const periodCount =
    periods?.length ??
    (session.breaks ? Math.ceil(duration / (35 * minute)) : 1)
  let period = 1
  let boundary = session.startedAt
  let resting = false
  for (; period <= periodCount; period++) {
    const focusMs = periods
      ? periods[period - 1] * minute
      : session.breaks
        ? 30 * minute
        : duration
    boundary = Math.min(boundary + focusMs, session.endsAt)
    if (clock < boundary || boundary === session.endsAt) break
    boundary = Math.min(boundary + breakMinutes * minute, session.endsAt)
    if (clock < boundary || boundary === session.endsAt) {
      resting = !finished
      break
    }
  }
  const phase: keyof typeof sessionPhaseLabels = finished
    ? "finished"
    : session.pausedAt !== undefined
      ? "paused"
      : resting
        ? "break"
        : "focus"
  return {
    phase,
    period,
    periodCount,
    paused: session.pausedAt !== undefined,
    finished,
    resting,
    elapsed: Math.min(duration, elapsed),
    duration,
    remaining: finished ? 0 : Math.max(0, boundary - clock),
    nextBoundary: boundary
  }
}
