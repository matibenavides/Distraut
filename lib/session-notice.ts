import type { ThemeMode } from "../types/filter"
import { transitionMessage, type SessionTransition } from "./session-transition"

export function createSessionNotice(document: Document) {
  const notice = document.createElement("div")
  notice.className = "distraut-session-notice"
  notice.setAttribute("role", "status")
  notice.setAttribute("aria-atomic", "true")
  let timeout: ReturnType<typeof setTimeout> | undefined

  function setTheme(theme?: ThemeMode) {
    if (theme) notice.dataset.theme = theme
    else delete notice.dataset.theme
  }

  function clear() {
    clearTimeout(timeout)
    notice.remove()
  }

  function mount() {
    const parent = document.fullscreenElement ?? document.body
    parent.appendChild(notice)
  }

  document.addEventListener("fullscreenchange", () => {
    if (notice.isConnected) mount()
  })
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear()
  })

  function show(phase: SessionTransition, pauseVideo = true, rest?: number) {
    if (document.visibilityState !== "visible") return false
    if (pauseVideo && (phase === "break" || phase === "finished")) {
      const players = document.querySelectorAll<HTMLVideoElement>(
        "ytd-reel-video-renderer[is-active] video, #movie_player video.html5-main-video"
      )
      Array.from(players)
        .find(
          (video) =>
            !video.paused && !video.ended && video.getClientRects().length
        )
        ?.pause()
    }
    // A native fullscreen video cannot render an HTML overlay.
    if (!document.body || document.fullscreenElement?.tagName === "VIDEO")
      return false
    clearTimeout(timeout)
    mount()
    notice.textContent = transitionMessage(phase, rest)
    timeout = setTimeout(clear, 6000)
    return true
  }

  return { show, clear, setTheme }
}
