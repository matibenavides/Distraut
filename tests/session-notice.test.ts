import assert from "node:assert/strict"
import { test } from "node:test"
import { parseHTML } from "linkedom"

import { getSessionTiming } from "../lib/session"
import { createSessionNotice } from "../lib/session-notice"
import type { StoredState } from "../types/filter"

test("los avisos siguen los límites observados en la pestaña visible", () => {
  const { document } = parseHTML("<html><body></body></html>")
  let visibility = "visible"
  Object.defineProperty(document, "visibilityState", { get: () => visibility })
  const update = createSessionNotice(document)
  const minute = 60000
  const session = { startedAt: 0, endsAt: 65 * minute, breaks: true }
  function at(now: number, current: StoredState["session"] = session) {
    update(current, getSessionTiming(current, now), now)
    return document.querySelector('[role="status"]')?.textContent
  }
  assert.equal(at(29 * minute), "")
  assert.match(at(30 * minute)!, /descanso/)
  assert.equal(at(31 * minute, { ...session, pausedAt: 31 * minute }), "")
  assert.equal(at(34 * minute), "")
  assert.match(at(35 * minute)!, /Vuelves a concentración/)
  visibility = "hidden"
  assert.equal(at(64 * minute), "")
  visibility = "visible"
  assert.equal(at(65 * minute), "")
  const next = { ...session, startedAt: 70 * minute, endsAt: 75 * minute }
  assert.equal(at(74 * minute, next), "")
  assert.match(at(75 * minute, next)!, /finalizada/)
  update(undefined, undefined, 76 * minute)
  assert.equal(document.querySelector('[role="status"]')?.textContent, "")
})
