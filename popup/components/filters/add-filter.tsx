import CheckOutlined from "@ant-design/icons/es/icons/CheckOutlined"
import CloseOutlined from "@ant-design/icons/es/icons/CloseOutlined"
import FolderAddOutlined from "@ant-design/icons/es/icons/FolderAddOutlined"
import PlusOutlined from "@ant-design/icons/es/icons/PlusOutlined"
import { Button, Tabs } from "antd"
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode
} from "react"

import {
  collectionVisibleForType,
  MAX_COLLECTION_NAME_LENGTH,
  orderedCollections
} from "../../../lib/filters"
import {
  addCollection,
  removeCollection,
  swapCollections
} from "../../../lib/storage/collections"
import {
  addFilter,
  moveFiltersToCollection,
  removeFilter
} from "../../../lib/storage/filters"
import type {
  Filter,
  FilterCollection,
  FilterType,
  StoredState
} from "../../../types/filter"
import type { Save } from "../../types"
import { CollectionRemoval } from "./collection-removal"

const dragType = "application/x-distraut-filters"
const folderDragType = "application/x-distraut-collection"

function FilterGroup({
  type,
  state,
  save,
  selected,
  toggle,
  startDrag,
  endDrag,
  dropTarget,
  createWithSelection,
  moveSelection,
  busy
}: {
  type: FilterType
  state: StoredState
  save: Save
  selected: ReadonlySet<string>
  toggle: (rule: Filter) => void
  startDrag: (event: DragEvent, rule: Filter) => void
  endDrag: () => void
  createWithSelection: (name: string, type: FilterType) => Promise<boolean>
  moveSelection: (group?: FilterCollection) => Promise<boolean>
  dropTarget: (
    group: FilterCollection | undefined,
    surface: FilterType
  ) => HTMLAttributes<HTMLElement>
  busy: boolean
}) {
  const [value, setValue] = useState("")
  const [message, setMessage] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const folders = useRef<HTMLElement>(null)
  const [marker, setMarker] = useState<{ top: number; height: number }>()
  const keyword = type === "keyword"
  const [activeGroup, setActiveGroup] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [collectionName, setCollectionName] = useState("")
  const byCollection = new Map<string, StoredState["filters"]>()
  for (const rule of state.filters) {
    if (rule.type !== type) continue
    const id = rule.collectionId ?? ""
    const entries = byCollection.get(id)
    if (entries) entries.push(rule)
    else byCollection.set(id, [rule])
  }
  const groups = orderedCollections(state.collections).filter(
    (group) =>
      selected.size > 0 || collectionVisibleForType(group, state.filters, type)
  )

  const active = groups.find((group) => group.id === activeGroup)
  const activeName = active?.name ?? "Individuales"
  const entries = [...(byCollection.get(active?.id ?? "") ?? [])].reverse()
  const canMoveHere = state.filters.some(
    (rule) => selected.has(rule.id) && rule.collectionId !== active?.id
  )

  useLayoutEffect(() => {
    const list = folders.current
    if (!list) return
    function place() {
      const item = list?.querySelector<HTMLElement>('[data-current="true"]')
      if (!item?.offsetHeight) return
      const { offsetTop: top, offsetHeight: height } = item
      setMarker((last) =>
        last?.top === top && last.height === height ? last : { top, height }
      )
    }
    place()
    const observer = new ResizeObserver(place)
    for (const item of list.querySelectorAll(".folder-item"))
      observer.observe(item)
    return () => observer.disconnect()
  }, [active?.id, state, selected.size])

  function openGroup(id: string) {
    setActiveGroup(id)
    setConfirmDelete(false)
  }

  function groupRemoved(group: FilterCollection) {
    openGroup("")
    setMessage(`Colección «${group.name}» eliminada.`)
  }

  async function requestRemoval(group: FilterCollection) {
    setMessage("")
    if (state.filters.some((rule) => rule.collectionId === group.id))
      setConfirmDelete(true)
    else if (
      await save(() => removeCollection(group.id, { onlyIfEmpty: true }))
    )
      groupRemoved(group)
  }

  useEffect(() => {
    if (message && input.current?.getClientRects().length) input.current.focus()
  }, [message])

  function removeButton(rule: Filter, collectionName?: string) {
    const origin = collectionName ? ` de la colección ${collectionName}` : ""
    return (
      <button
        type="button"
        aria-label={`Quitar ${keyword ? "palabra clave" : "canal"} ${rule.value}${origin}`}
        onClick={async () => {
          setMessage("")
          if (await save(() => removeFilter(rule.id)))
            setMessage(`Se eliminó «${rule.value}»${origin}.`)
        }}>
        <span aria-hidden="true">×</span>
      </button>
    )
  }

  function renderChip(rule: Filter, group?: FilterCollection) {
    const paused = !rule.enabled || group?.enabled === false
    return (
      <li
        key={rule.id}
        className="filter-chip"
        data-selected={selected.has(rule.id)}
        data-enabled={!paused}>
        <button
          type="button"
          className="select-chip"
          draggable={!busy}
          onDragStart={(e) => startDrag(e, rule)}
          onDragEnd={endDrag}
          onClick={() => toggle(rule)}
          aria-pressed={selected.has(rule.id)}>
          {selected.has(rule.id) && <CheckOutlined aria-hidden="true" />}
          {rule.value}
          {paused && <span className="chip-paused"> · en pausa</span>}
        </button>
        {removeButton(rule, group?.name)}
      </li>
    )
  }
  return (
    <div className="filter-group" data-type={type}>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          setMessage("")
          if (
            await save(async () => {
              const next = await addCollection(collectionName, undefined, type)
              const created = next.collections?.find(
                (group) => group.name === collectionName.trim()
              )
              if (created) openGroup(created.id)
              return next
            })
          ) {
            setMessage(`Colección «${collectionName.trim()}» creada.`)
            setCollectionName("")
          }
        }}>
        <label
          className="filter-group-title"
          htmlFor={`new-collection-${type}`}>
          Nueva colección
        </label>
        <div className="filter-entry">
          <input
            id={`new-collection-${type}`}
            required
            maxLength={MAX_COLLECTION_NAME_LENGTH}
            title={`Máximo ${MAX_COLLECTION_NAME_LENGTH} caracteres`}
            placeholder="Nombre de la colección"
            value={collectionName}
            onChange={(event) => {
              setCollectionName(event.target.value)
              setMessage("")
            }}
          />
          <button
            className="primary"
            aria-label="Crear colección"
            title="Crear colección">
            <FolderAddOutlined aria-hidden="true" />
          </button>
        </div>
        {selected.size > 0 && collectionName.trim() && (
          <Button
            className="create-and-move"
            size="small"
            disabled={busy}
            onClick={async () => {
              if (await createWithSelection(collectionName, type))
                setCollectionName("")
            }}>
            Crear y mover los seleccionados
          </Button>
        )}
      </form>
      <div className="folder-browser">
        <nav
          ref={folders}
          className="folder-index"
          aria-label={
            keyword ? "Colecciones de palabras" : "Colecciones de canales"
          }>
          {[undefined, ...groups].map((group) => {
            const id = group?.id ?? ""
            const count = byCollection.get(id)?.length ?? 0
            const current = id === (active?.id ?? "")
            return (
              <div key={id} className="folder-item" data-current={current}>
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  data-enabled={group?.enabled}
                  aria-description={
                    group?.enabled === false ? "Colección en pausa" : undefined
                  }
                  onClick={() => openGroup(id)}
                  {...dropTarget(group, type)}>
                  <span>{group?.name ?? "Individuales"}</span>
                  <span className="folder-count">{count}</span>
                </button>
                {group && current && (
                  <Button
                    size="small"
                    shape="circle"
                    aria-label={`Eliminar colección ${group.name}`}
                    title="Eliminar colección"
                    disabled={busy}
                    icon={<CloseOutlined />}
                    onClick={() => requestRemoval(group)}
                  />
                )}
              </div>
            )
          })}
          {marker && (
            <span
              className="folder-marker"
              data-paused={active?.enabled === false}
              aria-hidden="true"
              style={{
                height: marker.height,
                transform: `translateY(${marker.top}px)`
              }}
            />
          )}
        </nav>
        <div className="folder-content">
          <h3>{activeName}</h3>
          {active && !active.enabled && <small>Colección en pausa</small>}
          {active && confirmDelete ? (
            <CollectionRemoval
              group={active}
              state={state}
              save={save}
              onCancel={() => setConfirmDelete(false)}
              onRemoved={() => groupRemoved(active)}
            />
          ) : (
            <form
              className="tag-entry"
              onSubmit={async (event) => {
                event.preventDefault()
                setMessage("")
                if (await save(() => addFilter(type, value, active?.id))) {
                  setMessage(`«${value.trim()}» añadido a «${activeName}».`)
                  setValue("")
                }
              }}>
              <input
                ref={input}
                required
                value={value}
                aria-label={`${keyword ? "Añadir palabra a" : "Añadir canal a"} ${activeName}`}
                placeholder={keyword ? "Añadir palabra" : "Añadir canal"}
                onChange={(event) => {
                  setValue(event.target.value)
                  setMessage("")
                }}
              />
              <button
                aria-label={keyword ? "Añadir palabra" : "Añadir canal"}
                title="Añadir">
                <PlusOutlined aria-hidden="true" />
              </button>
            </form>
          )}
          {canMoveHere && (
            <Button size="small" onClick={() => moveSelection(active)}>
              Mover aquí
            </Button>
          )}
          {entries.length ? (
            <ul
              className="filter-chips"
              aria-label={`${keyword ? "Palabras" : "Canales"} de ${activeName}`}>
              {entries.map((rule) => renderChip(rule, active))}
            </ul>
          ) : (
            <small>
              {keyword
                ? "Escribe una palabra o frase del título y pulsa Enter."
                : "Escribe el nombre completo del canal y pulsa Enter."}
            </small>
          )}
        </div>
      </div>
      <small className="feedback" role="status">
        {message}
      </small>
    </div>
  )
}

export function AddFilter({
  state,
  save,
  busy,
  onManage,
  actions
}: {
  state: StoredState
  save: Save
  busy: boolean
  onManage: () => void
  actions: ReactNode
}) {
  const [marked, setMarked] = useState<Filter[]>([])
  const [over, setOver] = useState("")
  const [notice, setNotice] = useState("")
  const [dragged, setDragged] = useState<Filter[]>([])
  const [draggedFolder, setDraggedFolder] = useState<string>()
  const composer = useRef<HTMLDivElement>(null)
  const origins = new Map(marked.map((rule) => [rule.id, rule.collectionId]))
  const selected = state.filters.filter(
    (rule) => origins.has(rule.id) && origins.get(rule.id) === rule.collectionId
  )
  const selectedIds = new Set(selected.map((rule) => rule.id))
  useEffect(() => {
    if (notice && composer.current?.getClientRects().length)
      composer.current
        .querySelector<HTMLInputElement>(
          ".ant-tabs-content-active .tag-entry input"
        )
        ?.focus()
  }, [notice])

  function toggle(rule: Filter) {
    setNotice("")
    setMarked(
      selectedIds.has(rule.id)
        ? selected.filter((item) => item.id !== rule.id)
        : [...selected, rule]
    )
  }
  function startDrag(e: DragEvent, rule: Filter) {
    if (busy) {
      e.preventDefault()
      return
    }
    const batch = selectedIds.has(rule.id) ? selected : [...selected, rule]
    setDragged(batch)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData(dragType, "selection")
    setMarked(batch)
    setNotice("")
  }
  function endDrag() {
    setDragged([])
    setDraggedFolder(undefined)
    setOver("")
  }
  async function transfer(
    batch: Filter[],
    destination: FilterCollection | string | undefined,
    createdFrom?: FilterType
  ) {
    if (busy || !batch.length) return false
    const newCollection = typeof destination === "string"
    if (
      !newCollection &&
      batch.every((rule) => rule.collectionId === destination?.id)
    )
      return false
    if (
      await save(() =>
        newCollection
          ? addCollection(destination, batch, createdFrom)
          : moveFiltersToCollection(batch, destination?.id)
      )
    ) {
      setMarked([])
      setNotice(
        `${batch.length === 1 ? "1 filtro en" : batch.length + " filtros en"} «${newCollection ? destination.trim() : destination?.name ?? "Individuales"}».`
      )
      return true
    }
    return false
  }
  function dropTarget(
    group: FilterCollection | undefined,
    surface: FilterType
  ) {
    const target = `${surface}:${group?.id ?? ""}`
    const folderTab = !!group
    function accepts(e: DragEvent) {
      if (busy) return false
      if (draggedFolder)
        return (
          folderTab &&
          group.id !== draggedFolder &&
          e.dataTransfer.types.includes(folderDragType)
        )
      return (
        dragged.some((rule) => rule.collectionId !== group?.id) &&
        e.dataTransfer.types.includes(dragType)
      )
    }
    return {
      draggable: folderTab && !busy,
      onDragStart(e: DragEvent) {
        if (!folderTab || busy) return
        e.dataTransfer.setData(folderDragType, group.id)
        e.dataTransfer.effectAllowed = "move"
        setDraggedFolder(group.id)
      },
      onDragEnd: endDrag,
      "data-over": over === target,
      "data-reorder": !!draggedFolder && over === target,
      onDragOver(e: DragEvent) {
        if (!accepts(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        setOver(target)
      },
      onDragLeave(e: DragEvent) {
        if (
          e.relatedTarget instanceof Node &&
          e.currentTarget.contains(e.relatedTarget)
        )
          return
        setOver((current) => (current === target ? "" : current))
      },
      onDrop(e: DragEvent) {
        if (!accepts(e)) return
        e.preventDefault()
        endDrag()
        if (draggedFolder && group) {
          void save(() => swapCollections(draggedFolder, group.id))
        } else {
          void transfer(dragged, group)
        }
      }
    }
  }
  const controls = {
    state,
    save,
    busy,
    selected: selectedIds,
    toggle,
    startDrag,
    endDrag,
    dropTarget,
    moveSelection: (group?: FilterCollection) => transfer(selected, group),
    createWithSelection: (name: string, type: FilterType) =>
      transfer(selected, name, type)
  }
  return (
    <div className="filter-composer" ref={composer}>
      <div className="filter-composer-content">
        <Tabs
          className="filter-kind-tabs"
          aria-label="Tipo de filtro"
          tabBarExtraContent={actions}
          items={[
            {
              key: "keyword",
              label: "Palabras",
              children: <FilterGroup type="keyword" {...controls} />
            },
            {
              key: "channel",
              label: "Canales",
              children: <FilterGroup type="channel" {...controls} />
            }
          ]}
        />

        <small className="feedback" role="status">
          {notice}
        </small>
        <small className="selection-count" role="status">
          {selected.length > 0 &&
            `${selected.length} ${selected.length === 1 ? "filtro seleccionado" : "filtros seleccionados"}`}
        </small>
      </div>
      <button className="filter-library-link" onClick={onManage}>
        Gestionar filtros y colecciones{" "}
        <span aria-label={`${state.filters.length} filtros guardados`}>
          {state.filters.length}
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </div>
  )
}
