import assert from "node:assert/strict"
import { test } from "node:test"

import { shouldHideVideo } from "../lib/matching"
import { focusPeriods, getSessionTiming } from "../lib/session"
import { sessionTransitionPlan } from "../lib/session-transition"
import { settleStudyTime } from "../lib/statistics"
import type { StoredState } from "../types/filter"

test("el reparto incluye los descansos dentro del total elegido", () => {
  assert.deepEqual(focusPeriods(25, true), [25])
  assert.deepEqual(focusPeriods(29, true), [29])
  assert.deepEqual(focusPeriods(30, true), [20, 5])
  assert.deepEqual(focusPeriods(79, true), [37, 37])
  assert.deepEqual(focusPeriods(80, true), [23, 23, 24])
  assert.deepEqual(focusPeriods(80, false), [80])
  for (let minutes = 5; minutes <= 240; minutes++) {
    const periods = focusPeriods(minutes, true)
    assert.ok(periods.every((p) => p > 0 && Number.isInteger(p)))
    assert.equal(
      periods.reduce((sum, p) => sum + p, 0) + (periods.length - 1) * 5,
      minutes
    )
    assert.equal(
      periods.length,
      minutes < 30 ? 1 : minutes < 80 ? 2 : 3 + Math.floor((minutes - 80) / 30)
    )
  }
})

test("80 min comparten los límites de fase, alarmas y minutos de estudio", () => {
  const minute = 60000
  const session = {
    startedAt: 0,
    endsAt: 80 * minute,
    breaks: true,
    schedule: "distributed" as const
  }
  const state: StoredState = {
    schemaVersion: 1,
    enabled: true,
    filters: [],
    session
  }
  let pending = sessionTransitionPlan(state, undefined, 0).next
  for (const [at, phase, period, boundary] of [
    [0, "focus", 1, 23],
    [23, "break", 1, 28],
    [28, "focus", 2, 51],
    [51, "break", 2, 56],
    [56, "focus", 3, 80],
    [80, "finished", 3, 80]
  ] as const) {
    const timing = getSessionTiming(session, at * minute)!
    assert.deepEqual(
      [timing.phase, timing.period, timing.periodCount, timing.nextBoundary],
      [phase, period, 3, boundary * minute]
    )
    if (at) {
      const plan = sessionTransitionPlan(state, pending, at * minute)
      assert.equal(plan.phase, phase)
      pending = plan.next
    }
  }
  const paused = getSessionTiming(
    { ...session, pausedAt: 25 * minute },
    43 * minute
  )!
  assert.deepEqual(
    [paused.phase, paused.remaining, paused.resting],
    ["paused", 3 * minute, true]
  )
  const stats = settleStudyTime(state, session.endsAt).statistics!
  assert.equal(
    Object.values(stats.studyByDay).reduce((a, b) => a + b, 0),
    70 * minute
  )
})

test("concentración, descanso y fin comparten límites exactos", () => {
  const minute = 60000
  const session = { startedAt: 0, endsAt: 65 * minute, breaks: true }
  assert.equal(getSessionTiming(session, 29 * minute)!.remaining, minute)
  assert.equal(getSessionTiming(session, 30 * minute)!.resting, true)
  assert.equal(
    getSessionTiming(session, 30 * minute)!.nextBoundary,
    35 * minute
  )
  assert.equal(getSessionTiming(session, 35 * minute)!.resting, false)
  assert.equal(getSessionTiming(session, 64 * minute)!.remaining, minute)
  assert.equal(getSessionTiming(session, 65 * minute)!.finished, true)
  const paused = { ...session, pausedAt: 31 * minute }
  assert.deepEqual(
    getSessionTiming(paused, 40 * minute),
    getSessionTiming(paused, 100 * minute)
  )
  assert.equal(
    getSessionTiming({ startedAt: 0, endsAt: 30 * minute }, 29 * minute)!
      .remaining,
    minute
  )
})

test("una sesión pausada o en descanso restaura sin cambiar las reglas", () => {
  const now = Date.now()
  const state: StoredState = {
    schemaVersion: 1,
    enabled: true,
    filters: [{ id: "uno", type: "keyword", value: "React", enabled: true }],
    session: {
      startedAt: now - 31 * 60000,
      endsAt: now + 34 * 60000,
      breaks: true
    }
  }
  assert.equal(shouldHideVideo(state, { title: "React" }), false)
  state.session = { startedAt: now - 60000, endsAt: now + 60000, pausedAt: now }
  assert.equal(shouldHideVideo(state, { title: "React" }), false)
  delete state.session.pausedAt
  assert.equal(shouldHideVideo(state, { title: "React" }), true)
})
