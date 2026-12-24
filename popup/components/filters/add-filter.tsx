import CheckOutlined from "@ant-design/icons/es/icons/CheckOutlined"
import CloseOutlined from "@ant-design/icons/es/icons/CloseOutlined"
import FolderAddOutlined from "@ant-design/icons/es/icons/FolderAddOutlined"
import FontSizeOutlined from "@ant-design/icons/es/icons/FontSizeOutlined"
import PlusOutlined from "@ant-design/icons/es/icons/PlusOutlined"
import YoutubeOutlined from "@ant-design/icons/es/icons/YoutubeOutlined"
import { Button, Tabs } from "antd"
import {
  useEffect,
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
  const keyword = type === "keyword"
  const [activeGroup, setActiveGroup] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [collectionName, setCollectionName] = useState<string | null>(null)
  const collectionTrigger = useRef<HTMLButtonElement>(null)
  const editingCollection = collectionName !== null
  const byCollection = new Map<string, StoredState["filters"]>()
  for (const rule of state.filters) {
    if (rule.type !== type) continue
    const id = rule.collectionId ?? ""
    const entries = byCollection.get(id)
    if (entries) entries.push(rule)
    else byCollection.set(id, [rule])
  }
  const rules = (byCollection.get("") ?? []).reverse()
  const groups = orderedCollections(state.collections).filter(
    (group) =>
      selected.size > 0 || collectionVisibleForType(group, state.filters, type)
  )

  const active = groups.find((group) => group.id === activeGroup)
  const entries = active ? byCollection.get(active.id) ?? [] : rules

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
        onSubmit={async (e) => {
          e.preventDefault()
          setMessage("")
          if (await save(() => addFilter(type, value))) {
            openGroup("")
            setMessage(`«${value.trim()}» añadido.`)
            setValue("")
          }
        }}>
        <label className="filter-group-title" htmlFor={`new-${type}`}>
          {keyword ? "Añadir palabra individual" : "Añadir canal individual"}
        </label>
        <div className="filter-entry">
          <input
            ref={input}
            id={`new-${type}`}
            required
            value={value}
            placeholder={
              keyword
                ? "Palabra o frase del título"
                : "Nombre completo del canal"
            }
            onChange={(e) => {
              setValue(e.target.value)
              setMessage("")
            }}
          />
          <button
            className="primary"
            aria-label={keyword ? "Añadir palabra clave" : "Añadir canal"}>
            <PlusOutlined aria-hidden="true" />
          </button>
        </div>
      </form>
      <div className="folder-toolbar">
        <h3>Colecciones</h3>
        {editingCollection && (
          <form
            className="collection-tab-form"
            id={`collection-editor-${type}`}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                setCollectionName(null)
                collectionTrigger.current?.focus()
              }
            }}
            onSubmit={async (event) => {
              event.preventDefault()
              if (
                await save(async () => {
                  const next = await addCollection(
                    collectionName,
                    undefined,
                    type
                  )
                  const created = next.collections?.find(
                    (group) => group.name === collectionName.trim()
                  )
                  if (created) openGroup(created.id)
                  return next
                })
              ) {
                setCollectionName(null)
                setMessage(`Colección «${collectionName.trim()}» creada.`)
              }
            }}>
            <input
              autoFocus
              required
              aria-label="Nombre de la nueva colección"
              placeholder={`Nombre (máx. ${MAX_COLLECTION_NAME_LENGTH})`}
              title={`Máximo ${MAX_COLLECTION_NAME_LENGTH} caracteres`}
              maxLength={MAX_COLLECTION_NAME_LENGTH}
              value={collectionName}
              onChange={(event) => {
                setCollectionName(event.target.value)
                setMessage("")
              }}
            />
            <Button
              size="small"
              htmlType="submit"
              type="primary"
              aria-label="Crear colección"
              title="Crear colección"
              disabled={busy}>
              Crear
            </Button>
            {selected.size > 0 && collectionName.trim() && (
              <Button
                size="small"
                disabled={busy}
                onClick={async () => {
                  if (await createWithSelection(collectionName, type))
                    setCollectionName(null)
                }}>
                Crear y mover
              </Button>
            )}
          </form>
        )}
        <Button
          ref={collectionTrigger}
          className="new-collection-trigger"
          size="small"
          type="text"
          disabled={busy}
          icon={editingCollection ? <CloseOutlined /> : <FolderAddOutlined />}
          aria-expanded={editingCollection}
          aria-controls={
            editingCollection ? `collection-editor-${type}` : undefined
          }
          aria-label={
            editingCollection ? "Cerrar nueva colección" : "Nueva colección"
          }
          title={editingCollection ? "Cerrar" : "Nueva colección"}
          onClick={() => {
            setMessage("")
            setCollectionName(editingCollection ? null : "")
          }}>
          {!editingCollection && "Nueva"}
        </Button>
      </div>
      <div className="folder-browser">
        <nav
          className="folder-index"
          aria-label={keyword ? "Colecciones de palabras" : "Colecciones de canales"}>
          {[undefined, ...groups].map((group) => {
            const id = group?.id ?? ""
            const count = byCollection.get(id)?.length ?? 0
            const current = id === (active?.id ?? "")
            return (
              <div key={id} className="folder-item">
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
        </nav>
        <div className="folder-content">
          <h4>{active?.name ?? "Individuales"}</h4>
          {active && confirmDelete && (
            <CollectionRemoval
              group={active}
              state={state}
              save={save}
              onCancel={() => setConfirmDelete(false)}
              onRemoved={() => groupRemoved(active)}
            />
          )}
          {selected.size > 0 &&
            state.filters.some(
              (rule) =>
                selected.has(rule.id) && rule.collectionId !== active?.id
            ) && (
              <Button size="small" onClick={() => moveSelection(active)}>
                Mover aquí
              </Button>
            )}
          {active && !active.enabled && <small>Colección en pausa</small>}
          {entries.length ? (
            <ul
              className="filter-chips"
              aria-label={`${keyword ? "Palabras" : "Canales"} de ${active?.name ?? "Individuales"}`}>
              {entries.map((rule) => renderChip(rule, active))}
            </ul>
          ) : (
            <small>
              {keyword ? "Sin palabras aquí." : "Sin canales aquí."}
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
          ".ant-tabs-tabpane-active .filter-entry input"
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
