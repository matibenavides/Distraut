import type { StoredState, ThemeMode } from "../types/filter"
import { transitionMessage, type SessionTransition } from "./session-transition"

const phaseIcons: Record<SessionTransition, string> = {
  focus: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  break:
    "M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3v2M12 3v2",
  finished: "M5 12.5l4.5 4.5L19 7.5"
}

export function createSessionNotice(document: Document) {
  const notice = document.createElement("div")
  notice.className = "distraut-session-notice"
  notice.setAttribute("role", "status")
  notice.setAttribute("aria-atomic", "true")

  // El SVG se crea nodo a nodo porque YouTube restringe innerHTML.
  const svg = "http://www.w3.org/2000/svg"
  const icon = document.createElementNS(svg, "svg")
  icon.setAttribute("viewBox", "0 0 24 24")
  icon.setAttribute("aria-hidden", "true")
  const iconPath = document.createElementNS(svg, "path")
  icon.append(iconPath)
  const text = document.createElement("div")
  const title = document.createElement("div")
  title.className = "distraut-session-notice-title"
  const detail = document.createElement("div")
  detail.className = "distraut-session-notice-detail"
  text.append(title, detail)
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

  function show(
    phase: SessionTransition,
    session: NonNullable<StoredState["session"]>,
    pauseVideo = true
  ) {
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
  
    if (!document.body || document.fullscreenElement?.tagName === "VIDEO")
      return false
    clearTimeout(timeout)
    notice.replaceChildren()
    mount()
    const message = transitionMessage(phase, session)
    notice.dataset.phase = phase
    iconPath.setAttribute("d", phaseIcons[phase])
    title.textContent = message.title
    detail.textContent = message.detail
    notice.append(icon, text)
    timeout = setTimeout(clear, 6000)
    return true
  }

  return { show, clear, setTheme }
}
