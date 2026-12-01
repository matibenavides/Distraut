import assert from "node:assert/strict"
import { test } from "node:test"
import { parseHTML } from "linkedom"

import { createSessionNotice } from "../lib/session-notice"

test("el descanso y el vencimiento pausan el video visible y volver a concentración conserva la reproducción", () => {
  const { document } = parseHTML(
    '<html><body><video></video><div id="movie_player"><video class="html5-main-video"></video></div></body></html>'
  )
  let visibility = "hidden"
  let paused = false
  let pauses = 0
  Object.defineProperty(document, "visibilityState", { get: () => visibility })
  const player = document.querySelector<HTMLVideoElement>(
    "#movie_player video"
  )!
  Object.defineProperty(player, "paused", { get: () => paused })
  Object.defineProperty(player, "getClientRects", {
    value: () => [{ width: 640, height: 360 }]
  })
  player.pause = () => {
    pauses++
    paused = true
  }
  const notice = createSessionNotice(document)
  assert.equal(notice.show("break"), false)
  assert.equal(pauses, 0)
  visibility = "visible"
  try {
    for (const phase of ["break", "finished"] as const) {
      assert.equal(notice.show(phase, false), true)
      assert.equal(paused, false)
      assert.equal(pauses, 0)
    }
    assert.equal(notice.show("break"), true)
    const message = () => document.querySelector('[role="status"]')?.textContent
    assert.match(message()!, /descanso/)
    assert.equal(pauses, 1)
    notice.show("break")
    assert.equal(pauses, 1)
    paused = false
    assert.equal(notice.show("focus"), true)
    assert.match(message()!, /concentración/)
    assert.equal(pauses, 1)
    assert.equal(notice.show("finished"), true)
    assert.match(message()!, /finalizada/)
    assert.equal(paused, true)
    assert.equal(pauses, 2)
    paused = false
    Object.defineProperty(document, "fullscreenElement", { value: player })
    assert.equal(notice.show("break"), false)
    assert.equal(pauses, 3)
  } finally {
    notice.clear()
  }
  assert.equal(document.querySelector('[role="status"]'), null)
})
