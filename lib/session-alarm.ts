import audioPage from "url:../audio/session.html"

import { sessionSoundPlan, type SoundBoundary } from "./session-sound"
import { getStoredState, subscribeToStoredState } from "./storage"

const alarmName = "distraut-session-sound"

async function playSound(pending: SoundBoundary) {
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
  const { sound } = sessionSoundPlan(await getStoredState(), pending)
  if (!sound) return
  const result = await chrome.runtime.sendMessage({
    type: "play-session-sound",
    phase: sound
  })
  if (!result?.ok) throw new Error(result?.error || "El audio no respondió.")
}

async function reconcile() {
  const state = await getStoredState()
  const stored = await chrome.storage.session.get(alarmName)
  const pending: SoundBoundary | undefined = stored[alarmName]
  const { next, sound } = sessionSoundPlan(state, pending)
  // This marker outlives the worker, but expires when Chrome restarts.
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
  if (sound && pending) await playSound(pending)
}

export function observeSessionAlarms() {
  let queued = Promise.resolve()
  function schedule() {
    queued = queued
      .then(reconcile)
      .catch((error) =>
        console.error("Distraut: no se pudo preparar el aviso sonoro.", error)
      )
  }
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === alarmName) schedule()
  })
  chrome.runtime.onStartup.addListener(schedule)
  subscribeToStoredState(schedule, schedule)
  schedule()
}
