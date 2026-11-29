const tones = {
  break: [660, 440],
  focus: [440, 660],
  finished: [523, 659, 784]
}

async function play(notes: number[]) {
  const context = new AudioContext()
  try {
    await context.resume()
    const start = context.currentTime
    const ended = notes.map((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const at = start + index * 0.22
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.12, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.18)
      oscillator.connect(gain).connect(context.destination)
      const done = new Promise<void>((resolve) => {
        oscillator.onended = () => resolve()
      })
      oscillator.start(at)
      oscillator.stop(at + 0.19)
      return done
    })
    await Promise.all(ended)
  } finally {
    await context.close()
  }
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
  play(tones[phase]).then(
    () => respond({ ok: true }),
    (error: Error) => respond({ ok: false, error: error.message })
  )
  return true
})

export {}
