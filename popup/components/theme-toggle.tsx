import MoonOutlined from "@ant-design/icons/es/icons/MoonOutlined"
import SunOutlined from "@ant-design/icons/es/icons/SunOutlined"
import { Button } from "antd"

import type { ThemeMode } from "../../types/filter"

export function ThemeToggle({
  resolvedTheme,
  themePinned,
  toggleTheme
}: {
  resolvedTheme: ThemeMode
  themePinned: boolean
  toggleTheme: () => void
}) {
  const dark = resolvedTheme === "dark"
  const ThemeIcon = dark ? MoonOutlined : SunOutlined
  const themeTitle = dark
    ? themePinned
      ? "Tema noche fijado. Cambiar a día"
      : "Tema noche (automático). Cambiar a día"
    : themePinned
      ? "Tema día fijado. Cambiar a noche"
      : "Tema día (automático). Cambiar a noche"
  return (
    <Button
      className="option-toggle"
      type="text"
      htmlType="button"
      aria-label="Modo noche"
      aria-pressed={dark}
      title={themeTitle}
      onClick={toggleTheme}>
      <ThemeIcon key={resolvedTheme} aria-hidden="true" />
    </Button>
  )
}
