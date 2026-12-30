import audioPage from "url:../audio/session.html"

import {
  sessionTransitionPlan,
  transitionMessage,
  type SessionBoundary,
  type SessionTransition
} from "./session-transition"
import { getStoredState, subscribeToStoredState } from "./storage/state"

const alarmName = "distraut-session-sound"
// Chrome no admite alarmas a menos de 30 s, o de un minuto antes de Chrome 120.
const minimumAlarm = 60000

async function showNotice(phase: SessionTransition, boundary: SessionBoundary) {
  const window = await chrome.windows
    .getLastFocused({ populate: true })
    .catch(() => undefined)
  const tab = window?.focused && window.tabs?.find((item) => item.active)
  if (tab && tab.id !== undefined) {
    const reply = await chrome.tabs
      .sendMessage(
        tab.id,
        {
          type: "show-session-transition",
          boundary
        },
        { frameId: 0 }
      )
      .catch(() => undefined)
    if (reply?.shown) return
  }
  const state = await getStoredState({ omitStatistics: true })
  if (!state.session || sessionTransitionPlan(state, boundary).phase !== phase)
    return
  const { title, detail } = transitionMessage(phase, state.session)
  await chrome.notifications.create("distraut-session", {
    type: "basic",
    iconUrl: chrome.runtime.getURL(chrome.runtime.getManifest().icons!["128"]),
    title: `Distraut · ${title}`,
    message: detail,
    silent: true
  })
}

async function playSound(pending: SessionBoundary) {
  const documents = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT]
  })
  if (!documents.length) {
    await chrome.offscreen.createDocument({
      url: audioPage,
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: "Reproducir los avisos de la sesión de estudio."
    })
  }
  const state = await getStoredState({ omitStatistics: true })
  const { phase } = sessionTransitionPlan(state, pending)
  if (!phase || state.sessionSounds === false) return
  const result = await chrome.runtime.sendMessage({
    type: "play-session-sound",
    phase
  })
  if (!result?.ok) throw new Error(result?.error || "El audio no respondió.")
}

async function reconcile(): Promise<SessionBoundary | undefined> {
  const state = await getStoredState({ omitStatistics: true })
  if (!state.privacy) return undefined
  const stored = await chrome.storage.session.get(alarmName)
  const pending: SessionBoundary | undefined = stored[alarmName]
  const { next, phase } = sessionTransitionPlan(state, pending)
  if (next) {
    if (
      pending?.when !== next.when ||
      pending.start !== next.start ||
      pending.end !== next.end ||
      !(await chrome.alarms.get(alarmName))
    ) {
      await chrome.alarms.create(alarmName, { when: next.when })
      await chrome.storage.session.set({ [alarmName]: next })
    }
  } else {
    if (pending) await chrome.storage.session.remove(alarmName)
    await chrome.alarms.clear(alarmName)
  }
  if (phase && pending) {
    await Promise.all([
      showNotice(phase, pending),
      state.sessionSounds !== false && playSound(pending)
    ])
  }
  return next
}

export function observeSessionAlarms() {
  let queued = Promise.resolve()
  let nearTimer: ReturnType<typeof setTimeout> | undefined
  function schedule() {
    queued = queued
      .then(reconcile)
      .then((next) => {
        clearTimeout(nearTimer)
        const wait = next && next.when - Date.now()
        if (wait !== undefined && wait < minimumAlarm)
          nearTimer = setTimeout(schedule, Math.max(0, wait))
      })
      .catch((error) =>
        console.error(
          "Distraut: no se pudo entregar el aviso de sesión.",
          error
        )
      )
  }
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === alarmName) schedule()
  })
  chrome.runtime.onStartup.addListener(schedule)
  subscribeToStoredState(schedule, schedule, { omitStatistics: true })
  schedule()
}
