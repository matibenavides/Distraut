import type { SessionPace, StoredState } from "../types/filter"

const minute = 60000
export const minimumBreakSession = 30
export const minimumSessionMinutes = 5
export const maximumSessionMinutes = 240
export const breakMinutes = 5
export const minimumFocusMinutes = 5
export const minimumRestMinutes = 1
export const maximumRestMinutes = 60
export const minimumPaceSession = 2 * minimumFocusMinutes + minimumRestMinutes

export function isSessionLength(minutes: unknown): minutes is number {
  return isWithin(minutes, minimumSessionMinutes, maximumSessionMinutes)
}

export function isSessionPace(pace: unknown): pace is SessionPace {
  return (
    typeof pace === "object" &&
    pace !== null &&
    "focus" in pace &&
    "rest" in pace &&
    isWithin(pace.focus, minimumFocusMinutes, maximumSessionMinutes) &&
    isWithin(pace.rest, minimumRestMinutes, maximumRestMinutes)
  )
}

// Ajusta los tiempos elegidos para que quepa al menos un descanso entre dos
// bloques. En sesiones más cortas no cabe ninguno y se devuelven sin cambios.
export function fitPace(
  minutes: number | null,
  focus: number | null,
  rest: number | null
) {
  if (!isSessionLength(minutes) || minutes < minimumPaceSession)
    return {
      fits: false,
      focus,
      rest,
      maxFocus: maximumSessionMinutes,
      maxRest: maximumRestMinutes
    }
  const room = minutes - minimumFocusMinutes
  const fittedRest = rest && Math.min(rest, room - minimumFocusMinutes)
  const maxFocus = room - (fittedRest || minimumRestMinutes)
  const fittedFocus = focus && Math.min(focus, maxFocus)
  return {
    fits: true,
    focus: fittedFocus,
    rest: fittedRest,
    maxFocus,
    maxRest: Math.min(
      maximumRestMinutes,
      room - Math.max(fittedFocus ?? 0, minimumFocusMinutes)
    )
  }
}

function isWithin(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  )
}

export function focusPeriods(
  minutes: number,
  breaks: boolean,
  pace?: SessionPace
): number[] {
  if (breaks && pace) {
    const cycle = pace.focus + pace.rest
    const count = Math.max(
      0,
      Math.floor((minutes - minimumFocusMinutes) / cycle)
    )
    return [
      ...Array.from({ length: count }, () => pace.focus),
      minutes - count * cycle
    ]
  }
  if (!breaks || minutes < minimumBreakSession) return [minutes]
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
  const periods = focusPeriods(
    duration / minute,
    !!session.breaks,
    session.pace
  )
  const rest = session.pace?.rest ?? breakMinutes
  const periodCount = periods.length
  let period = 1
  let boundary = session.startedAt
  let resting = false
  for (; period <= periodCount; period++) {
    boundary = Math.min(boundary + periods[period - 1] * minute, session.endsAt)
    if (clock < boundary || boundary === session.endsAt) break
    boundary = Math.min(boundary + rest * minute, session.endsAt)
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
