import { theme as antdTheme, type ThemeConfig } from "antd"
import { useEffect, useState } from "react"

import type { ThemeMode } from "../types/filter"

const THEME_CACHE_KEY = "distraut-theme"
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)"

// Debe mantenerse sincronizado con :root y :root[data-theme="dark"] en popup/styles/tokens.css.
export const themePalettes = {
  light: {
    colorPrimary: "#126e87",
    colorSuccess: "#1793b5",
    colorError: "#a62639",
    colorTextBase: "#0a0d0f",
    colorBgBase: "#ecf1f4",
    colorText: "#0a0d0f",
    colorTextSecondary: "#526a7a",
    colorTextLightSolid: "#f0f3f5",
    colorBgLayout: "#ecf1f4",
    colorBgContainer: "#ffffff",
    colorBgElevated: "#ffffff",
    colorBorder: "#becfda",
    colorLink: "#0c495a",
    borderRadius: 12,
    fontFamily: '"Scope One", system-ui, -apple-system, "Segoe UI", sans-serif'
  },
  dark: {
    colorPrimary: "#1aa5cb",
    colorSuccess: "#1aa5cb",
    colorError: "#f28b9c",
    colorTextBase: "#f0f3f5",
    colorBgBase: "#0b1013",
    colorText: "#f0f3f5",
    colorTextSecondary: "#a3b6c2",
    colorTextLightSolid: "#031217",
    colorBgLayout: "#0b1013",
    colorBgContainer: "#131b20",
    colorBgElevated: "#1e2b33",
    colorBorder: "#253641",
    colorLink: "#78d4ed",
    borderRadius: 12,
    fontFamily: '"Scope One", system-ui, -apple-system, "Segoe UI", sans-serif'
  }
} as const

export function getPopupTheme(mode: ThemeMode): ThemeConfig {
  return {
    algorithm:
      mode === "dark" ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: themePalettes[mode]
  }
}

function readCachedTheme(): ThemeMode | undefined {
  try {
    const cached = localStorage.getItem(THEME_CACHE_KEY)
    return cached === "light" || cached === "dark" ? cached : undefined
  } catch {
    return undefined
  }
}

function applyDocumentTheme(theme?: ThemeMode) {
  if (typeof document === "undefined") return
  if (theme) document.documentElement.dataset.theme = theme
  else delete document.documentElement.dataset.theme
}

export function applyInitialTheme() {
  applyDocumentTheme(readCachedTheme())
}

export function useThemeMode(storedTheme?: ThemeMode) {
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(DARK_MEDIA_QUERY).matches
      : false
  )

  useEffect(() => {
    const media = window.matchMedia(DARK_MEDIA_QUERY)
    setSystemDark(media.matches)
    const onChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    applyDocumentTheme(storedTheme)
    try {
      if (storedTheme) localStorage.setItem(THEME_CACHE_KEY, storedTheme)
      else localStorage.removeItem(THEME_CACHE_KEY)
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }, [storedTheme])

  const systemTheme: ThemeMode = systemDark ? "dark" : "light"
  const effectiveTheme = storedTheme ?? readCachedTheme()
  return {
    systemTheme,
    resolvedTheme: effectiveTheme ?? systemTheme
  }
}
