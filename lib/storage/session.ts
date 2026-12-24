import {
  maximumSessionMinutes,
  minimumBreakSession,
  minimumSessionMinutes
} from "../session"
import { updateState } from "./state"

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
