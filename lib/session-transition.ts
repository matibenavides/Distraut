import type { StoredState } from "../types/filter"
import { getSessionTiming } from "./session"

export const transitionMessages = {
  break: "Comienza tu descanso de 5 minutos.",
  focus: "Vuelves a concentración.",
  finished: "Sesión de estudio finalizada."
}

export type SessionTransition = keyof typeof transitionMessages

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
