import type { SessionPace } from "../../types/filter"
import {
  focusPeriods,
  isSessionLength,
  isSessionPace,
  maximumSessionMinutes,
  minimumSessionMinutes
} from "../session"
import { updateState } from "./state"

export function startStudySession(
  minutes: number,
  breaks = false,
  pace?: SessionPace
) {
  if (!isSessionLength(minutes))
    return Promise.reject(
      new Error(
        `Elige una duración de ${minimumSessionMinutes} a ${maximumSessionMinutes} minutos.`
      )
    )
  if (pace && !isSessionPace(pace))
    return Promise.reject(
      new Error("Los tiempos de concentración y descanso no son válidos.")
    )
  return updateState(({ pomodoro, ...state }) => {
    const startedAt = Date.now()
    return {
      ...state,
      ...(pace && { pomodoro: { minutes, ...pace } }),
      enabled: true,
      session: {
        startedAt,
        endsAt: startedAt + minutes * 60000,
        breaks: focusPeriods(minutes, breaks, pace).length > 1,
        ...(pace && { pace })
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
        session: {
          ...session,
          // El reloj del equipo pudo atrasarse después de comenzar.
          pausedAt: session.pausedAt ?? Math.max(now, session.startedAt)
        }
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
