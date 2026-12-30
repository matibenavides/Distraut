import type { StoredState } from "../types/filter"
import { getSessionTiming, sessionPhaseLabels } from "./session"

export type SessionTransition = "break" | "focus" | "finished"

function minutesText(time: number): string {
  const minutes = Math.ceil(time / 60000)
  return `${minutes} ${minutes === 1 ? "minuto" : "minutos"}`
}

export function transitionMessage(
  phase: SessionTransition,
  session: NonNullable<StoredState["session"]>,
  now = Date.now()
) {
  const timing = getSessionTiming(session, now)!
  const details = {
    focus: `Período ${timing.period} de ${timing.periodCount} · ${minutesText(timing.remaining)}`,
    break: `${minutesText(timing.remaining)} para despejarte`,
    finished: `Completaste ${minutesText(timing.duration)}`
  }
  return { title: sessionPhaseLabels[phase], detail: details[phase] }
}

export interface SessionBoundary {
  start: number
  end: number
  when: number
}

// Chrome puede demorar hasta un minuto las alarmas y los temporizadores de una
// pestaña oculta. Pasado este margen, el aviso ya no corresponde.
const maxDelay = 90000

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
    now - pending.when <= maxDelay &&
    getSessionTiming(session, pending.when - 1)?.nextBoundary === pending.when
  return {
    next,
    phase: due && timing.phase !== "paused" ? timing.phase : undefined
  }
}
