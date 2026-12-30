import type { PlasmoCSConfig } from "plasmo"

import { SCAN_YOUTUBE_FEED, scanYouTubeFeed } from "./lib/feed-suggestions"
import { observePlayback } from "./lib/playback"
import { getSessionTiming } from "./lib/session"
import { createSessionNotice } from "./lib/session-notice"
import {
  sessionTransitionPlan,
  type SessionBoundary
} from "./lib/session-transition"
import { createStatisticsRecorder } from "./lib/statistics"
import { getStoredState, subscribeToStoredState } from "./lib/storage/state"
import {
  applyVideoFilters,
  observeVideoChanges,
  pausePlayingVideo
} from "./lib/youtube-dom"
import type { StoredState } from "./types/filter"

export const config: PlasmoCSConfig = {
  matches: ["https://www.youtube.com/*"],
  css: ["styles/youtube.css"]
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !currentState?.privacy) return
  if (message?.type === SCAN_YOUTUBE_FEED)
    respond(scanYouTubeFeed(document, currentState?.filters))
  if (message?.type === "show-session-transition" && !sender.tab) {
    const { session } = currentState
    const { phase } = sessionTransitionPlan(currentState, message.boundary)
    respond({
      shown: !!phase && !!session && sessionNotice?.show(phase, session)
    })
  }
})

let stateChanged = false
let currentState: StoredState | undefined
let appliedSignature: string | undefined
let expiryTimer: ReturnType<typeof setTimeout> | undefined
let boundary: SessionBoundary | undefined
let stopVideos: (() => void) | undefined
let stopPlayback: (() => void) | undefined
let recordHidden: ReturnType<typeof createStatisticsRecorder> | undefined
let sessionNotice: ReturnType<typeof createSessionNotice> | undefined

function configureStatistics(statisticsId?: string | null) {
  const clearing = !!statisticsId && !!currentState?.privacy?.statisticsId
  stopPlayback?.()
  stopPlayback = undefined
  recordHidden = undefined
  if (!statisticsId) return

  stopPlayback = observePlayback(document, async (start, end) => {
    if (!chrome.runtime?.id) return stopProcessing()
    const result = await chrome.runtime.sendMessage({
      type: "record-playback",
      statisticsId,
      start,
      end
    })
    if (!result?.ok)
      throw new Error(result?.error || "No se pudo guardar la reproducción.")
  })
  recordHidden = createStatisticsRecorder(async (videos, shorts) => {
    const result = await chrome.runtime.sendMessage({
      type: "record-hidden",
      statisticsId,
      videos,
      shorts
    })
    if (!result?.ok)
      throw new Error(result?.error || "No se pudo guardar el recuento.")
  }, clearing)
}

function applyFilters(state: StoredState): void {
  if (!chrome.runtime?.id) return stopProcessing()
  const hidden = applyVideoFilters(document, state)
  recordHidden?.(hidden).catch((error) =>
    console.error("Distraut: no se pudieron guardar las estadísticas.", error)
  )
}

function filteringSignature(state: StoredState): string {
  const timing = getSessionTiming(state.session)
  return JSON.stringify([
    {
      ...state,
      session: state.session && {
        ...state.session,
        accountedThrough: undefined
      }
    },
    timing?.phase,
    timing?.nextBoundary
  ])
}

// Cada pestaña pausa su propio video, esté o no a la vista.
function pauseAtBoundary(state: StoredState): void {
  const { next, phase } = sessionTransitionPlan(state, boundary)
  boundary = next
  if (state.pauseVideo !== false && (phase === "break" || phase === "finished"))
    pausePlayingVideo(document)
}

function receiveState(state: StoredState): void {
  if (!state.privacy || !chrome.runtime?.id) return stopProcessing()
  sessionNotice ??= createSessionNotice(document)
  sessionNotice.setTheme(state.theme)
  stopVideos ??= observeVideoChanges(document, () => {
    if (currentState) applyFilters(currentState)
  })
  if (state.privacy.statisticsId !== currentState?.privacy?.statisticsId)
    configureStatistics(state.privacy.statisticsId)
  if (
    currentState?.session?.startedAt !== state.session?.startedAt ||
    currentState?.session?.endsAt !== state.session?.endsAt ||
    currentState?.session?.pausedAt !== state.session?.pausedAt
  )
    sessionNotice.clear()
  currentState = state
  appliedSignature = filteringSignature(state)
  clearTimeout(expiryTimer)
  applyFilters(state)
  pauseAtBoundary(state)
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

function reportError(error: Error): void {
  console.error("Distraut: no se pudieron leer los filtros.", error)
  stopProcessing()
}

function stopProcessing() {
  if (!currentState) return
  currentState = undefined
  boundary = undefined
  sessionNotice?.clear()
  stopVideos?.()
  stopVideos = undefined
  configureStatistics()
  clearTimeout(expiryTimer)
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
    if (currentState && filteringSignature(state) === appliedSignature)
      currentState = state
    else receiveState(state)
  },
  (error) => {
    stateChanged = true
    reportError(error)
  },
  { omitStatistics: true }
)

getStoredState({ omitStatistics: true })
  .then((state) => {
    if (!stateChanged) {
      receiveState(state)
    }
  })
  .catch((error) => {
    if (!stateChanged) reportError(error)
  })
