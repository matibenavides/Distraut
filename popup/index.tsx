import CoffeeOutlined from "@ant-design/icons/es/icons/CoffeeOutlined"
import FireOutlined from "@ant-design/icons/es/icons/FireOutlined"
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
  getStoredState,
  setFilteringEnabled,
  setShortsHidden,
  setSuggestedHidden,
  setTheme,
  subscribeToStoredState,
  useUntimedFiltering
} from "../lib/storage"
import type { StoredState } from "../types/filter"
import { AddFilter } from "./components/filters/add-filter"
import { CollectionJsonMenu } from "./components/filters/collection-json-menu"
import { FeedSuggestions } from "./components/filters/feed-suggestions"
import { RuleLibrary } from "./components/filters/rule-library"
import {
  About,
  Activation,
  DeleteStatistics,
  StatisticsPrivacy
} from "./components/privacy"
import { StatisticsPanel } from "./components/statistics/statistics"
import { StudySession } from "./components/study-session/study-session"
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
  const [canReset, setCanReset] = useState(false)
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
  const timing = getSessionTiming(
    state?.privacy ? state.session : undefined,
    now
  )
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
      setCanReset(false)
      setError("")
    }
    function failed(err: Error) {
      setState(undefined)
      setCanReset(err instanceof StatisticsReadError)
      setError(err.message)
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
  const feedback = (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!state ? (
        error ? (
          <button onClick={() => setAttempt((n) => n + 1)}>
            Volver a cargar
          </button>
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
        <main className="popup">
          {feedback}
          {canReset && (
            <DeleteStatistics
              busy={busy}
              save={save}
              onDeleted={statisticsDeleted}
            />
          )}
        </main>
      </ConfigProvider>
    )

  const goToActivation = state.privacy
    ? undefined
    : () => {
        setPrivacyOpen(false)
        setTab("session")
        requestAnimationFrame(() =>
          document.getElementById("activate-distraut")?.focus()
        )
      }
  function closeAbout() {
    setAboutOpen(false)
    requestAnimationFrame(() => aboutLink.current?.focus())
  }
  const offerStatistics = !state.privacy?.statisticsId && !state.statistics
  const showRegistration = offerStatistics || privacyOpen
  const sessionPanel = (
    <>
      {feedback}
      {state && (
        <fieldset disabled={busy} aria-busy={busy}>
          <StudySession
            state={state}
            save={save}
            now={now}
            resolvedTheme={resolvedTheme}
            themePinned={pinnedTheme !== undefined}
            toggleTheme={toggleTheme}
          />
          {!state.privacy ? (
            <Activation busy={busy} save={save} />
          ) : (
            <>
              <div className="filter-control row">
                <label htmlFor="filtering">Habilitar filtros de YouTube</label>
                <Switch
                  id="filtering"
                  checked={state.enabled && !expired}
                  disabled={busy}
                  onChange={(enabled) =>
                    save(() =>
                      enabled && expired
                        ? useUntimedFiltering()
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
                  aria-describedby="shorts-help"
                  onChange={(hidden) => save(() => setShortsHidden(hidden))}
                />
              </div>
              {/* <small id="shorts-help">
            Independiente de los filtros y de la sesión de estudio.
          </small> */}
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
            </>
          )}
        </fieldset>
      )}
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
      {state && (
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
                      onActivate={goToActivation}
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
      )}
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
            </div>
          }
          items={[
            { key: "session", label: "Sesión", children: sessionPanel },
            { key: "filters", label: "Filtros", children: filterPanel },
            {
              key: "statistics",
              label: "Estadísticas",
              children: (
                <>
                  {aboutOpen && <About onBack={closeAbout} />}
                  <div
                    hidden={aboutOpen}
                    className={aboutOpen ? undefined : "footer-layout"}>
                    {!offerStatistics && (
                      <div className="statistics-content" hidden={privacyOpen}>
                        <StatisticsPanel
                          state={state}
                          error={error}
                          now={now}
                          openPrivacy={() => setPrivacyOpen(true)}
                        />
                      </div>
                    )}
                    {showRegistration && (
                      <StatisticsPrivacy
                        enabled={!!state.privacy?.statisticsId}
                        hasStatistics={!!state.statistics}
                        aboutLink={aboutLink}
                        openAbout={() => setAboutOpen(true)}
                        onActivate={goToActivation}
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
                </>
              )
            }
          ]}
        />
      </main>
    </ConfigProvider>
  )
}
export default IndexPopup
