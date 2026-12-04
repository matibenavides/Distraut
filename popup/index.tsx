import CoffeeOutlined from "@ant-design/icons/es/icons/CoffeeOutlined"
import FireOutlined from "@ant-design/icons/es/icons/FireOutlined"
import MehOutlined from "@ant-design/icons/es/icons/MehOutlined"
import { ConfigProvider, Switch, Tabs } from "antd"
import { useEffect, useRef, useState } from "react"

import { MAX_COLLECTION_NAME_LENGTH, orderedCollections } from "../lib/filters"
import {
  getSessionTiming,
  isConcentrating,
  sessionPhaseLabels
} from "../lib/session"
import {
  addCollection,
  getStoredState,
  removeCollection,
  setCollectionEnabled,
  setFilteringEnabled,
  setShortsHidden,
  setSuggestedHidden,
  subscribeToStoredState,
  swapCollections,
  useUntimedFiltering
} from "../lib/storage"
import type { FilterCollection, StoredState } from "../types/filter"
import { AddFilter } from "./components/filters/add-filter"
import { CollectionJsonMenu } from "./components/filters/collection-json-menu"
import { FeedSuggestions } from "./components/filters/feed-suggestions"
import { RuleLibrary } from "./components/filters/rule-library"
import { StatisticsPanel } from "./components/statistics/statistics"
import { StudySession } from "./components/study-session/study-session"
import { popupTheme } from "./theme"
import type { Save } from "./types"

import "./popup.css"

function IndexPopup() {
  const [state, setState] = useState<StoredState>()
  const [tab, setTab] = useState("session")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [selectionCount, setSelectionCount] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<"home" | "collections" | "rules">("home")
  const [origin, setOrigin] = useState("")
  const [fromCollections, setFromCollections] = useState(false)
  const [name, setName] = useState("")
  const [deleting, setDeleting] = useState("")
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
  const inCollection =
    view === "rules"
      ? state?.collections?.find((group) => group.id === origin)
      : undefined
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
      setError("")
    }
    function failed(err: Error) {
      setState(undefined)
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
  }, [view])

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
  function openRules(id = "") {
    setDeleting("")
    setOrigin(id)
    setFromCollections(view === "collections")
    setView("rules")
  }
  function collectionRemoval(
    group: FilterCollection,
    empty: boolean,
    onRemoved?: () => void
  ) {
    async function remove(onlyIfEmpty: boolean) {
      if (await save(() => removeCollection(group.id, { onlyIfEmpty }))) {
        setDeleting("")
        onRemoved?.()
      }
    }
    return !empty && deleting === group.id ? (
      <div className="row">
        <span>¿Eliminar con sus filtros?</span>
        <button onClick={() => setDeleting("")}>Cancelar</button>
        <button onClick={() => remove(false)}>Eliminar</button>
      </div>
    ) : (
      <button
        aria-label={`Eliminar colección ${group.name}`}
        onClick={() => (empty ? void remove(true) : setDeleting(group.id))}>
        Eliminar colección
      </button>
    )
  }
  const groups = orderedCollections(state?.collections)
  function collectionRow(group: FilterCollection, index = 0) {
    const rules = state!.filters.filter(
      (rule) => rule.collectionId === group.id
    )
    const titles = rules.filter((rule) => rule.type === "keyword").length
    return (
      <div key={group.id} className="collection-row">
        <div className="row">
          <button
            className="collection-name"
            onClick={() => openRules(group.id)}>
            <strong>{group.name}</strong>
            <small>
              {titles} palabras · {rules.length - titles} canales
            </small>
          </button>
          <button
            className="pill"
            aria-label={`${group.enabled ? "Pausar" : "Reanudar"} ${group.name}`}
            aria-pressed={group.enabled}
            onClick={() =>
              save(() => setCollectionEnabled(group.id, !group.enabled))
            }>
            {group.enabled ? "Activa" : "Pausada"}
          </button>
        </div>
        {view === "collections" && groups.length > 1 && (
          <div>
            <button
              aria-label={`Subir ${group.name}`}
              disabled={index === 0}
              onClick={() =>
                save(() => swapCollections(group.id, groups[index - 1].id))
              }>
              ↑ Subir
            </button>
            <button
              aria-label={`Bajar ${group.name}`}
              disabled={index === groups.length - 1}
              onClick={() =>
                save(() => swapCollections(group.id, groups[index + 1].id))
              }>
              ↓ Bajar
            </button>
          </div>
        )}
        {(view === "collections" || rules.length === 0) &&
          collectionRemoval(group, rules.length === 0)}
      </div>
    )
  }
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
  const sessionPanel = (
    <>
      {feedback}
      {state && (
        <fieldset disabled={busy} aria-busy={busy}>
          <StudySession state={state} save={save} now={now} />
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
        </fieldset>
      )}
    </>
  )
  const filterPanel = (
    <>
      {view !== "home" && (
        <button
          className="back"
          onClick={() => {
            setDeleting("")
            setView(
              view === "rules" && fromCollections ? "collections" : "home"
            )
            setError("")
          }}>
          {view === "rules" && fromCollections
            ? "‹ Volver a colecciones"
            : "‹ Volver a filtros"}
        </button>
      )}
      {view !== "home" && (
        <h1 ref={heading} tabIndex={-1}>
          {view === "rules"
            ? inCollection?.name ?? "Filtros guardados"
            : "Colecciones"}
        </h1>
      )}
      {feedback}
      {state && (
        <fieldset disabled={busy} aria-busy={busy}>
          {view === "home" && (
            <>
              <section
                ref={filterWorkspace}
                tabIndex={-1}
                className="filter-workspace"
                aria-label="Palabras y canales ocultos">
                <AddFilter
                  state={state}
                  save={save}
                  busy={busy}
                  onSelectionCount={setSelectionCount}
                  actions={
                    <div className="filter-heading-actions">
                      <FeedSuggestions
                        busy={busy}
                        collections={state.collections}
                      />
                      <CollectionJsonMenu
                        state={state}
                        save={save}
                        busy={busy}
                      />
                    </div>
                  }
                />
                <small className="selection-count" role="status">
                  {selectionCount > 0
                    ? `${selectionCount} ${selectionCount === 1 ? "filtro seleccionado" : "filtros seleccionados"}`
                    : ""}
                </small>
                <button
                  className="manage-folders"
                  onClick={() => setView("collections")}>
                  Gestionar colecciones
                </button>
                <button
                  className="filter-library-link"
                  onClick={() => openRules()}>
                  Filtros guardados <span>{state.filters.length}</span>
                  <span aria-hidden="true">›</span>
                </button>
              </section>
            </>
          )}
          {view === "collections" && (
            <div className="filter-collection-manager">
              <form
                className="create-form"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (await save(() => addCollection(name))) setName("")
                }}>
                <label htmlFor="group-name">
                  Nueva colección (máx. {MAX_COLLECTION_NAME_LENGTH} caracteres)
                </label>
                <div className="row">
                  <input
                    id="group-name"
                    maxLength={MAX_COLLECTION_NAME_LENGTH}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Juegos"
                    required
                  />
                  <button className="primary">Crear</button>
                </div>
              </form>
              <div className="collection-list">{groups.map(collectionRow)}</div>
              {!groups.length && <p>Todavía no tienes colecciones.</p>}
            </div>
          )}
          {view === "rules" && (
            <>
              {inCollection &&
                collectionRemoval(
                  inCollection,
                  !state.filters.some(
                    (rule) => rule.collectionId === inCollection.id
                  ),
                  () => setView(fromCollections ? "collections" : "home")
                )}
              <RuleLibrary
                key={inCollection?.id ?? "all"}
                state={state}
                initialOrigin={inCollection?.id ?? ""}
                save={save}
              />
            </>
          )}
        </fieldset>
      )}
    </>
  )
  return (
    <ConfigProvider theme={popupTheme}>
      <main
        className={`popup ${tab === "filters" && inCollection ? "popup-collection" : ""}`}>
        <Tabs
          className="popup-tabs"
          activeKey={tab}
          onChange={setTab}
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
                <StatisticsPanel state={state} error={error} now={now} />
              )
            }
          ]}
        />
      </main>
    </ConfigProvider>
  )
}
export default IndexPopup
