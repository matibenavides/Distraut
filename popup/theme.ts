import { theme as antdTheme, type ThemeConfig } from "antd"
import { useEffect, useLayoutEffect, useState } from "react"

import type { ThemeMode } from "../types/filter"

const THEME_CACHE_KEY = "distraut-theme"
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)"

export const themePalettes = {
  light: {
    colorPrimary: "#0a708c",
    colorSuccess: "#118aaa",
    colorError: "#a62639",
    colorTextBase: "#0a161b",
    colorBgBase: "#f3f8fa",
    colorText: "#0a161b",
    colorTextSecondary: "#4d6671",
    colorTextLightSolid: "#ffffff",
    colorBgLayout: "#f3f8fa",
    colorBgContainer: "#ffffff",
    colorBgElevated: "#ffffff",
    colorBorder: "#c5d9e1",
    colorLink: "#07566c",
    borderRadius: 12,
    fontFamily: '"Scope One", system-ui, -apple-system, "Segoe UI", sans-serif'
  },
  dark: {
    colorPrimary: "#2fb0d2",
    colorPrimaryHover: "#5cc8e4",
    colorSuccess: "#2fb0d2",
    colorError: "#f28b9c",
    colorTextBase: "#eef6f9",
    colorBgBase: "#0a1215",
    colorText: "#eef6f9",
    colorTextSecondary: "#a2b9c3",
    colorTextLightSolid: "#031a21",
    colorBgLayout: "#0a1215",
    colorBgContainer: "#121d22",
    colorBgElevated: "#1a2a31",
    colorBorder: "#263d47",
    colorLink: "#84d8ee",
    borderRadius: 12,
    fontFamily: '"Scope One", system-ui, -apple-system, "Segoe UI", sans-serif'
  }
} as const


const nightAlgorithm: typeof antdTheme.darkAlgorithm = (seed, map) => ({
  ...antdTheme.darkAlgorithm(seed, map),
  colorPrimary: seed.colorPrimary
})

export function getPopupTheme(mode: ThemeMode): ThemeConfig {
  const palette = themePalettes[mode]
  return {
    algorithm: mode === "dark" ? nightAlgorithm : antdTheme.defaultAlgorithm,
    token: palette,
    components: {
      Tooltip: {
        colorBgSpotlight: palette.colorBgElevated,
        colorTextLightSolid: palette.colorText
      }
    }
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
