import { observeSessionAlarms } from "./lib/session-alarm"
import { recordHiddenCounts, recordPlayback } from "./lib/storage"

observeSessionAlarms()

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
