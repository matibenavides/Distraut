import assert from "node:assert/strict"
import { test } from "node:test"

import { sessionTransitionPlan } from "../lib/session-transition"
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
  let { next } = sessionTransitionPlan(state, undefined, minute)
  for (const [at, phase] of [
    [31, "break"],
    [36, "focus"],
    [66, "finished"]
  ] as const) {
    const now = at * minute
    assert.equal(next?.when, now)
    const plan = sessionTransitionPlan(state, next, now)
    assert.equal(plan.phase, phase)
    assert.deepEqual(
      sessionTransitionPlan({ ...state, sessionSounds: false }, next, now),
      plan
    )
    next = plan.next
    assert.equal(sessionTransitionPlan(state, next, now).phase, undefined)
  }
  assert.equal(next, undefined)
})

test("pausa, fin manual, sesión reemplazada, reinicio y despertar tardío", () => {
  const { next } = sessionTransitionPlan(state, undefined, minute)
  const now = 31 * minute
  for (const current of [
    { ...state, session: { ...session, pausedAt: now - 1 } },
    { ...state, session: undefined }
  ])
    assert.deepEqual(sessionTransitionPlan(current, next, now), {})
  const restarted = { ...state, session: { ...session, startedAt: now } }
  assert.equal(sessionTransitionPlan(restarted, next, now).phase, undefined)
  assert.equal(sessionTransitionPlan(state, undefined, now).phase, undefined)
  assert.equal(sessionTransitionPlan(state, next, now + 31000).phase, undefined)
  assert.equal(
    sessionTransitionPlan(state, next, now + 31000).next?.when,
    36 * minute
  )
})
