import { observeSessionAlarms } from "./lib/session-alarm"
import {
  maintainStatistics,
  recordHiddenCounts,
  recordPlayback
} from "./lib/storage/statistics"
import { observeStudyTime } from "./lib/study-alarm"

observeSessionAlarms()
observeStudyTime()

const retentionAlarm = "distraut-statistics-retention"
async function scheduleRetention() {
  const midnight = new Date()
  midnight.setHours(24, 0, 0, 0)
  await chrome.alarms.create(retentionAlarm, { when: midnight.getTime() })
  await maintainStatistics()
}

function cleanStatistics() {
  scheduleRetention().catch((error) =>
    console.error(
      "Distraut: no se pudo completar la limpieza de estadísticas.",
      error
    )
  )
}
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === retentionAlarm) cleanStatistics()
})
chrome.runtime.onStartup.addListener(cleanStatistics)
chrome.runtime.onInstalled.addListener(cleanStatistics)

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "record-hidden" && message?.type !== "record-playback")
    return
  if (
    typeof message.statisticsId !== "string" ||
    !message.statisticsId ||
    sender.id !== chrome.runtime.id ||
    !sender.url?.startsWith("https://www.youtube.com/")
  ) {
    respond({ ok: false, error: "Origen no permitido." })
    return
  }
  const operation =
    message.type === "record-playback"
      ? recordPlayback(message.statisticsId, message.start, message.end)
      : recordHiddenCounts(message.statisticsId, message.videos, message.shorts)
  operation.then(
    () => respond({ ok: true }),
    (error) =>
      respond({
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo guardar el recuento."
      })
  )
  return true
})
