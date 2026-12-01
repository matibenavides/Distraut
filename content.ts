import type { PlasmoCSConfig } from "plasmo"

import { SCAN_YOUTUBE_FEED, scanYouTubeFeed } from "./lib/feed-suggestions"
import { observePlayback } from "./lib/playback"
import { getSessionTiming } from "./lib/session"
import { createSessionNotice } from "./lib/session-notice"
import { sessionTransitionPlan } from "./lib/session-transition"
import { createStatisticsRecorder } from "./lib/statistics"
import { getStoredState, subscribeToStoredState } from "./lib/storage"
import { applyVideoFilters, observeVideoChanges } from "./lib/youtube-dom"
import type { StoredState } from "./types/filter"

export const config: PlasmoCSConfig = {
  matches: ["https://www.youtube.com/*"],
  css: ["styles/youtube.css"]
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return
  if (message?.type === SCAN_YOUTUBE_FEED)
    respond(scanYouTubeFeed(document, currentState?.filters))
  if (message?.type === "show-session-transition" && !sender.tab) {
    const phase =
      currentState &&
      sessionTransitionPlan(currentState, message.boundary).phase
    respond({
      shown: !!phase && sessionNotice.show(phase, currentState?.pauseVideo)
    })
  }
})

observePlayback(document, async (start, end) => {
  const result = await chrome.runtime.sendMessage({
    type: "record-playback",
    start,
    end
  })
  if (!result?.ok)
    throw new Error(result?.error || "No se pudo guardar la reproducción.")
})

let stateChanged = false
let currentState: StoredState | undefined
let expiryTimer: ReturnType<typeof setTimeout> | undefined
const sessionNotice = createSessionNotice(document)
const recordHidden = createStatisticsRecorder(async (videos, shorts) => {
  const result = await chrome.runtime.sendMessage({
    type: "record-hidden",
    videos,
    shorts
  })
  if (!result?.ok)
    throw new Error(result?.error || "No se pudo guardar el recuento.")
})

function applyFilters(state: StoredState): void {
  const hidden = applyVideoFilters(document, state)
  recordHidden(hidden).catch((error) =>
    console.error("Distraut: no se pudieron guardar las estadísticas.", error)
  )
}

function receiveState(state: StoredState): void {
  if (
    currentState?.session?.startedAt !== state.session?.startedAt ||
    currentState?.session?.endsAt !== state.session?.endsAt ||
    currentState?.session?.pausedAt !== state.session?.pausedAt
  )
    sessionNotice.clear()
  currentState = state
  clearTimeout(expiryTimer)
  applyFilters(state)
  const now = Date.now()
  const timing = getSessionTiming(state.session, now)
  if (timing && !timing.finished && !timing.paused) {
    expiryTimer = setTimeout(
      () => {
        if (currentState) receiveState(currentState)
      },
      Math.max(1, timing.nextBoundary - Date.now())
    )
  }
}

document.addEventListener("visibilitychange", () => {
  if (currentState) receiveState(currentState)
})

observeVideoChanges(document, () => {
  if (currentState) applyFilters(currentState)
})

function reportError(error: Error): void {
  currentState = undefined
  sessionNotice.clear()
  clearTimeout(expiryTimer)
  console.error("Distraut: no se pudieron leer los filtros.", error)
  document
    .querySelectorAll(
      ".distraut-hidden, .distraut-shorts-hidden, .distraut-suggested-hidden"
    )
    .forEach((card) => {
      card.classList.remove(
        "distraut-hidden",
        "distraut-shorts-hidden",
        "distraut-suggested-hidden"
      )
    })
}

subscribeToStoredState(
  (state) => {
    stateChanged = true
    receiveState(state)
  },
  (error) => {
    stateChanged = true
    reportError(error)
  }
)

getStoredState()
  .then((state) => {
    if (!stateChanged) {
      receiveState(state)
    }
  })
  .catch((error) => {
    if (!stateChanged) reportError(error)
  })
