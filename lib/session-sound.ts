import type { StoredState } from "../types/filter"
import { getSessionTiming } from "./session"

export interface SoundBoundary {
  start: number
  end: number
  when: number
}

export function sessionSoundPlan(
  state: StoredState,
  pending: SoundBoundary | undefined,
  now = Date.now()
) {
  const { session } = state
  if (
    !session ||
    session.pausedAt !== undefined ||
    state.sessionSounds === false
  )
    return {}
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
  return { next, sound: due ? timing.phase : undefined }
}
