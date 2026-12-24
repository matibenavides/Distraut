import type { StoredState, ThemeMode } from "../../types/filter"
import { updatePreferences } from "./state"

export async function setFilteringEnabled(
  enabled: boolean
): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, enabled }))
}

export function setShortsHidden(hideShorts: boolean): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, hideShorts }))
}

export function setSuggestedHidden(
  hideSuggested: boolean
): Promise<StoredState> {
  return updatePreferences((state) => ({ ...state, hideSuggested }))
}

export function setSessionSounds(sessionSounds: boolean) {
  return updatePreferences((state) => ({ ...state, sessionSounds }))
}

export function setPauseVideo(pauseVideo: boolean) {
  return updatePreferences((state) => ({ ...state, pauseVideo }))
}

export function setTheme(theme?: ThemeMode) {
  if (theme !== undefined && theme !== "light" && theme !== "dark")
    return Promise.reject(new Error("El tema elegido no es compatible."))
  return updatePreferences(({ theme: _, ...state }) =>
    theme === undefined ? state : { ...state, theme }
  )
}
