import type { StoredState } from "../types/filter"
import { breakMinutes, getSessionTiming } from "./session"

export type SessionTransition = "break" | "focus" | "finished"

export function transitionMessage(
  phase: SessionTransition,
  rest = breakMinutes
): string {
  if (phase === "focus") return "Vuelves a concentración."
  if (phase === "finished") return "Sesión de estudio finalizada."
  return `Comienza tu descanso de ${rest} ${rest === 1 ? "minuto" : "minutos"}.`
}

export interface SessionBoundary {
  start: number
  end: number
  when: number
}

export function sessionTransitionPlan(
  state: StoredState,
  pending: SessionBoundary | undefined,
  now = Date.now()
) {
  const { session } = state
  if (!session || session.pausedAt !== undefined) return {}
  const timing = getSessionTiming(session, now)!
  const next = timing.finished
    ? undefined
    : {
        start: session.startedAt,
        end: session.endsAt,
        when: timing.nextBoundary
      }
  const due =
    pending &&
    pending.start === session.startedAt &&
    pending.end === session.endsAt &&
    now >= pending.when &&
    now - pending.when <= 30000 &&
    getSessionTiming(session, pending.when - 1)?.nextBoundary === pending.when
  return {
    next,
    phase: due && timing.phase !== "paused" ? timing.phase : undefined
  }
}
