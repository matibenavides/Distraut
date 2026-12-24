import { theme as antdTheme, type ThemeConfig } from "antd"
import { useEffect, useLayoutEffect, useState } from "react"

import type { ThemeMode } from "../types/filter"

const THEME_CACHE_KEY = "distraut-theme"
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)"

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
    colorPrimaryHover: "#4ac6e8",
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


const nightAlgorithm: typeof antdTheme.darkAlgorithm = (seed, map) => ({
  ...antdTheme.darkAlgorithm(seed, map),
  colorPrimary: seed.colorPrimary
})

export function getPopupTheme(mode: ThemeMode): ThemeConfig {
  return {
    algorithm: mode === "dark" ? nightAlgorithm : antdTheme.defaultAlgorithm,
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

function readSystemTheme(): ThemeMode {
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? "dark" : "light"
}

function applyDocumentTheme(theme: ThemeMode) {
  const root = document.documentElement
  if (root.dataset.theme === theme) return
  root.dataset.theme = theme

  root.dataset.themeSwitching = ""
  requestAnimationFrame(() =>
    requestAnimationFrame(() => delete root.dataset.themeSwitching)
  )
}

export function applyInitialTheme() {
  applyDocumentTheme(readCachedTheme() ?? readSystemTheme())
}

export function useThemeMode(loaded: boolean, storedTheme?: ThemeMode) {
  const [pinnedTheme, setPinnedTheme] = useState(readCachedTheme)
  const [systemTheme, setSystemTheme] = useState(readSystemTheme)
  const resolvedTheme = pinnedTheme ?? systemTheme

  useEffect(() => {
    const media = window.matchMedia(DARK_MEDIA_QUERY)
    const update = () => setSystemTheme(media.matches ? "dark" : "light")
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  useLayoutEffect(() => {
    if (loaded) setPinnedTheme(storedTheme)
  }, [loaded, storedTheme])

  useLayoutEffect(() => applyDocumentTheme(resolvedTheme), [resolvedTheme])

  useLayoutEffect(() => {
    try {
      if (pinnedTheme) localStorage.setItem(THEME_CACHE_KEY, pinnedTheme)
      else localStorage.removeItem(THEME_CACHE_KEY)
    } catch {}
  }, [pinnedTheme])

  return { pinnedTheme, resolvedTheme, systemTheme, setPinnedTheme }
}
