import assert from "node:assert/strict"
import { test } from "node:test"

import { sessionSoundPlan } from "../lib/session-sound"
import type { StoredState } from "../types/filter"

const minute = 60000
const session = { startedAt: minute, endsAt: 66 * minute, breaks: true }
const state: StoredState = {
  enabled: true,
  schemaVersion: 1,
  filters: [],
  session
}

test("cada límite automático tiene una señal y se consume al programar el siguiente", () => {
  let { next } = sessionSoundPlan(state, undefined, minute)
  for (const [at, phase] of [
    [31, "break"],
    [36, "focus"],
    [66, "finished"]
  ] as const) {
    const now = at * minute
    assert.equal(next?.when, now)
    const plan = sessionSoundPlan(state, next, now)
    assert.equal(plan.sound, phase)
    next = plan.next
    assert.equal(sessionSoundPlan(state, next, now).sound, undefined)
  }
  assert.equal(next, undefined)
})

test("silencio, pausa, fin manual, sesión reemplazada, reinicio y despertar tardío", () => {
  const { next } = sessionSoundPlan(state, undefined, minute)
  const now = 31 * minute
  for (const current of [
    { ...state, sessionSounds: false },
    { ...state, session: { ...session, pausedAt: now - 1 } },
    { ...state, session: undefined }
  ])
    assert.deepEqual(sessionSoundPlan(current, next, now), {})
  const restarted = { ...state, session: { ...session, startedAt: now } }
  assert.equal(sessionSoundPlan(restarted, next, now).sound, undefined)
  assert.equal(sessionSoundPlan(state, undefined, now).sound, undefined)
  assert.equal(sessionSoundPlan(state, next, now + 31000).sound, undefined)
  assert.equal(
    sessionSoundPlan(state, next, now + 31000).next?.when,
    36 * minute
  )
})
