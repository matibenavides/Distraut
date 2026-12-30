import CoffeeOutlined from "@ant-design/icons/es/icons/CoffeeOutlined"
import FireOutlined from "@ant-design/icons/es/icons/FireOutlined"
import InfoCircleOutlined from "@ant-design/icons/es/icons/InfoCircleOutlined"
import MehOutlined from "@ant-design/icons/es/icons/MehOutlined"
import { ConfigProvider, message, Switch, Tabs } from "antd"
import { useEffect, useRef, useState } from "react"

import {
  getSessionTiming,
  isConcentrating,
  sessionPhaseLabels
} from "../lib/session"
import { StatisticsReadError } from "../lib/statistics-vault"
import {
  setFilteringEnabled,
  setShortsHidden,
  setSuggestedHidden,
  setTheme
} from "../lib/storage/preferences"
import { startUntimedFiltering } from "../lib/storage/session"
import { getStoredState, subscribeToStoredState } from "../lib/storage/state"
import type { StoredState } from "../types/filter"
import { AddFilter } from "./components/filters/add-filter"
import { CollectionJsonMenu } from "./components/filters/collection-json-menu"
import { FeedSuggestions } from "./components/filters/feed-suggestions"
import { RuleLibrary } from "./components/filters/rule-library"
import {
  About,
  DeleteStatistics,
  StatisticsPrivacy,
  Welcome
} from "./components/privacy"
import { StatisticsPanel } from "./components/statistics/statistics"
import { StudySession } from "./components/study-session/study-session"
import { ThemeToggle } from "./components/theme-toggle"
import { applyInitialTheme, getPopupTheme, useThemeMode } from "./theme"
import type { Save } from "./types"

import "./popup.css"

applyInitialTheme()

function IndexPopup() {
  const [state, setState] = useState<StoredState>()
  const { pinnedTheme, resolvedTheme, systemTheme, setPinnedTheme } =
    useThemeMode(!!state, state?.theme)
  const [notice, noticeHolder] = message.useMessage()
  const [tab, setTab] = useState("session")
  const [error, setError] = useState("")
  const [statisticsError, setStatisticsError] = useState("")
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const aboutLink = useRef<HTMLButtonElement>(null)
  const [managing, setManaging] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (!state?.session && tab !== "statistics") return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [state?.session?.endsAt, tab])
  const timing = getSessionTiming(state?.session, now)
  const expired = !!timing?.finished
  const SessionIcon =
    timing?.phase === "paused"
      ? MehOutlined
      : timing?.phase === "break"
        ? CoffeeOutlined
        : FireOutlined
  const suggestedBySession = isConcentrating(state?.session, now)
  const heading = useRef<HTMLHeadingElement>(null)
  const filterWorkspace = useRef<HTMLElement>(null)
  const sessionHeading = useRef<HTMLHeadingElement>(null)
  const focusedBeforeSave = useRef<HTMLElement | null>(null)
  const welcoming = !!state && !state.privacy

  useEffect(() => {
    // Al aceptar, la bienvenida desaparece y el foco pasa al título.
    if (welcoming) return () => sessionHeading.current?.focus()
  }, [welcoming])

  useEffect(() => {
    if (!busy && document.activeElement === document.body) {
      const previous = focusedBeforeSave.current
      if (previous) {
        const target = previous.isConnected
          ? previous
          : tab === "session"
            ? sessionHeading.current
            : heading.current ?? filterWorkspace.current
        target?.focus()
        focusedBeforeSave.current = null
      }
    }
  }, [busy])

  useEffect(() => {
    let current = true
    let changed = false
    function receive(next: StoredState) {
      setState(next)
      setStatisticsError("")
      setError("")
    }
    function failed(err: Error) {
      // Sin estadísticas, los filtros y la sesión siguen disponibles.
      const rest = err instanceof StatisticsReadError ? err.state : undefined
      setState(rest)
      setStatisticsError(rest ? err.message : "")
      setError(rest ? "" : err.message)
    }
    const unsubscribe = subscribeToStoredState(
      (next) => {
        changed = true
        receive(next)
      },
      (err) => {
        changed = true
        failed(err)
      }
    )
    getStoredState()
      .then((next) => {
        if (current && !changed) receive(next)
      })
      .catch((err) => {
        if (current && !changed) failed(err)
      })
    return () => {
      current = false
      unsubscribe()
    }
  }, [attempt])

  useEffect(() => {
    ;(heading.current ?? filterWorkspace.current)?.focus()
  }, [managing])

  const save: Save = async (operation) => {
    focusedBeforeSave.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    setBusy(true)
    setError("")
    try {
      // onChanged also updates other open popups and YouTube tabs.
      await operation()
      return true
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el cambio."
      )
      return false
    } finally {
      setBusy(false)
    }
  }

  async function toggleTheme() {
    const next = resolvedTheme === "dark" ? "light" : "dark"
    const pinned = next === systemTheme ? undefined : next
    setPinnedTheme(pinned)
    setError("")
    try {
      await setTheme(pinned)
    } catch (err) {
      setPinnedTheme(state?.theme)
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el cambio."
      )
    }
  }
  const statisticsDeleted = () => void notice.success("Estadísticas eliminadas")
  const reload = () => setAttempt((n) => n + 1)
  const feedback = (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!state ? (
        error ? (
          <button onClick={reload}>Volver a cargar</button>
        ) : (
          <p role="status">Cargando reglas…</p>
        )
      ) : null}
    </>
  )
  if (!state)
    return (
      <ConfigProvider theme={getPopupTheme(resolvedTheme)}>
        {noticeHolder}
        <main className="popup">{feedback}</main>
      </ConfigProvider>
    )

  const themeToggle = (
    <ThemeToggle
      resolvedTheme={resolvedTheme}
      themePinned={pinnedTheme !== undefined}
      toggleTheme={toggleTheme}
    />
  )
  if (welcoming)
    return (
      <ConfigProvider theme={getPopupTheme(resolvedTheme)}>
        <main className="popup">
          <Welcome
            busy={busy}
            save={save}
            error={error}
            themeToggle={themeToggle}
          />
        </main>
      </ConfigProvider>
    )

  function closeAbout() {
    setAboutOpen(false)
    requestAnimationFrame(() => aboutLink.current?.focus())
  }
  const offerStatistics = !state.privacy?.statisticsId && !state.statistics
  const showRegistration = offerStatistics || privacyOpen
  const sessionPanel = (
    <>
      {aboutOpen && <About onBack={closeAbout} />}
      <div className="session-content" hidden={aboutOpen}>
        {feedback}
        <fieldset disabled={busy} aria-busy={busy}>
          <StudySession state={state} save={save} now={now} />
          <h2 className="youtube-heading">Contenido de YouTube</h2>
          <div className="filter-control row">
            <label htmlFor="filtering">Habilitar filtros de YouTube</label>
            <Switch
              id="filtering"
              checked={state.enabled && !expired}
              disabled={busy}
              onChange={(enabled) =>
                save(() =>
                  enabled && expired
                    ? startUntimedFiltering()
                    : setFilteringEnabled(enabled)
                )
              }
            />
          </div>
          {(timing?.paused || timing?.resting) && (
            <small>
              La sesión reactivará los filtros habilitados al volver a
              concentración.
            </small>
          )}
          <div className="filter-control row">
            <label htmlFor="hide-shorts">Ocultar Shorts</label>
            <Switch
              id="hide-shorts"
              checked={state.hideShorts ?? false}
              disabled={busy}
              onChange={(hidden) => save(() => setShortsHidden(hidden))}
            />
          </div>
          <div className="filter-control row">
            <label htmlFor="hide-suggested">Ocultar videos sugeridos</label>
            <Switch
              id="hide-suggested"
              checked={!!state.hideSuggested || suggestedBySession}
              disabled={busy || suggestedBySession}
              aria-describedby="suggested-help"
              onChange={(hidden) => save(() => setSuggestedHidden(hidden))}
            />
          </div>
          <small id="suggested-help">
            {suggestedBySession
              ? "Activo por la sesión. Al pausar o finalizar se recupera tu selección independiente."
              : "Oculta el panel junto al reproductor."}
          </small>
        </fieldset>
        <button
          type="button"
          ref={aboutLink}
          className="about-link"
          onClick={() => setAboutOpen(true)}>
          <InfoCircleOutlined aria-hidden="true" />
          Acerca de y privacidad
        </button>
      </div>
    </>
  )
  const filterPanel = (
    <>
      {managing && (
        <>
          <button
            className="back"
            onClick={() => {
              setManaging(false)
              setError("")
            }}>
            ‹ Volver a filtros
          </button>
          <h1 ref={heading} tabIndex={-1}>
            Gestionar filtros y colecciones
          </h1>
        </>
      )}
      {feedback}
      <fieldset disabled={busy} aria-busy={busy}>
        {managing ? (
          <RuleLibrary state={state} save={save} />
        ) : (
          <section
            ref={filterWorkspace}
            tabIndex={-1}
            className="filter-workspace footer-layout"
            aria-label="Palabras y canales ocultos">
            <AddFilter
              state={state}
              save={save}
              busy={busy}
              onManage={() => setManaging(true)}
              actions={
                <div className="filter-heading-actions">
                  <FeedSuggestions
                    busy={busy}
                    collections={state.collections}
                  />
                  <CollectionJsonMenu state={state} save={save} busy={busy} />
                </div>
              }
            />
          </section>
        )}
      </fieldset>
    </>
  )
  return (
    <ConfigProvider theme={getPopupTheme(resolvedTheme)}>
      {noticeHolder}
      <main
        className="popup"
        onKeyDown={(event) => {
          if (aboutOpen && event.key === "Escape") closeAbout()
        }}>
        <Tabs
          className="popup-tabs"
          activeKey={tab}
          onChange={(next) => {
            setAboutOpen(false)
            setPrivacyOpen(false)
            setTab(next)
          }}
          tabBarGutter={16}
          tabBarExtraContent={
            <div className="popup-identity">
              {timing && !expired && (
                <span
                  className="session-indicator"
                  data-phase={timing.phase}
                  role="img"
                  aria-label={sessionPhaseLabels[timing.phase]}
                  title={sessionPhaseLabels[timing.phase]}>
                  <SessionIcon key={timing.phase} aria-hidden="true" />
                </span>
              )}
              <h1 ref={sessionHeading} tabIndex={-1}>
                Distraut
              </h1>
              {themeToggle}
            </div>
          }
          items={[
            { key: "session", label: "Sesión", children: sessionPanel },
            { key: "filters", label: "Filtros", children: filterPanel },
            {
              key: "statistics",
              label: "Estadísticas",
              children: statisticsError ? (
                <div className="footer-layout">
                  <p role="alert" className="error statistics-content">
                    {error || statisticsError}
                  </p>
                  <div className="row statistics-footer">
                    <DeleteStatistics
                      busy={busy}
                      save={save}
                      onDeleted={statisticsDeleted}
                    />
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={reload}>
                      Volver a cargar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="footer-layout">
                  {!offerStatistics && (
                    <div className="statistics-content" hidden={privacyOpen}>
                      <StatisticsPanel
                        state={state}
                        now={now}
                        openPrivacy={() => setPrivacyOpen(true)}
                      />
                    </div>
                  )}
                  {showRegistration && (
                    <StatisticsPrivacy
                      enabled={!!state.privacy?.statisticsId}
                      hasStatistics={!!state.statistics}
                      busy={busy}
                      error={error}
                      save={save}
                      onDeleted={statisticsDeleted}
                      close={(saved) => {
                        if (!saved && offerStatistics) setTab("session")
                        setPrivacyOpen(false)
                        setError("")
                      }}
                    />
                  )}
                </div>
              )
            }
          ]}
        />
      </main>
    </ConfigProvider>
  )
}
export default IndexPopup
