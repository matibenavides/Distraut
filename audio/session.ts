function play(phase: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = document.getElementById(phase)
    if (!(audio instanceof HTMLAudioElement)) {
      reject(new Error("No se encontró el aviso sonoro."))
      return
    }
    if (phase === "focus") audio.volume = 0.45
    audio.onended = () => resolve()
    audio.onerror = () =>
      reject(new Error("No se pudo cargar el aviso sonoro."))
    audio.play().catch(reject)
  })
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.tab ||
    message?.type !== "play-session-sound"
  )
    return
  const phase: unknown = message.phase
  if (phase !== "break" && phase !== "focus" && phase !== "finished") return
  play(phase).then(
    () => respond({ ok: true }),
    (error: Error) => respond({ ok: false, error: error.message })
  )
  return true
})

export {}
