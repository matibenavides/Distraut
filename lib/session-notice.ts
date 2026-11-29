import type { StoredState } from "../types/filter"
import type { getSessionTiming } from "./session"

const noticeDuration = 6000
const messages = {
  break: "Comienza tu descanso de 5 minutos.",
  focus: "Vuelves a concentración.",
  finished: "Sesión de estudio finalizada."
}

export function createSessionNotice(document: Document) {
  const notice = document.createElement("div")
  notice.className = "distraut-session-notice"
  notice.setAttribute("role", "status")
  notice.setAttribute("aria-atomic", "true")
  let previous: StoredState["session"]
  let boundary: number | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined

  return (
    session: StoredState["session"],
    timing: ReturnType<typeof getSessionTiming>,
    now: number
  ) => {
    const visible = document.visibilityState === "visible"
    const continuing =
      session &&
      previous &&
      session.startedAt === previous.startedAt &&
      session.endsAt === previous.endsAt &&
      session.pausedAt === undefined &&
      previous.pausedAt === undefined
    if (!visible || !continuing) {
      clearTimeout(timeout)
      notice.textContent = ""
    }
    if (visible && timing) {
      const parent = document.fullscreenElement ?? document.body
      if (notice.parentNode !== parent) parent.appendChild(notice)
      if (
        continuing &&
        timing.phase !== "paused" &&
        boundary !== undefined &&
        now >= boundary &&
        now - boundary < noticeDuration
      ) {
        notice.textContent = messages[timing.phase]
        clearTimeout(timeout)
        timeout = setTimeout(() => {
          notice.textContent = ""
        }, noticeDuration)
      }
    }
    previous = session
    boundary =
      visible && timing && !timing.finished && !timing.paused
        ? timing.nextBoundary
        : undefined
  }
}
