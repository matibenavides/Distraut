import type { ThemeConfig } from "antd"

// Debe mantenerse sincronizado con :root en popup/styles/tokens.css.
export const popupTheme: ThemeConfig = {
  token: {
    colorPrimary: "#6141b8",
    colorSuccess: "#257c65",
    colorError: "#872342",
    colorText: "#30293f",
    colorTextSecondary: "#625b70",
    colorBgLayout: "#fcfaff",
    colorBgContainer: "#ffffff",
    colorBgElevated: "#ffffff",
    colorBorder: "#ded6e8",
    borderRadius: 12,
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif'
  }
}
