import CaretRightFilled from "@ant-design/icons/es/icons/CaretRightFilled"
import DeleteOutlined from "@ant-design/icons/es/icons/DeleteOutlined"
import EditOutlined from "@ant-design/icons/es/icons/EditOutlined"
import PauseOutlined from "@ant-design/icons/es/icons/PauseOutlined"
import SettingOutlined from "@ant-design/icons/es/icons/SettingOutlined"
import { Button, Dropdown } from "antd"
import { useEffect, useRef, useState } from "react"

import {
  MAX_COLLECTION_NAME_LENGTH,
  normalizeFilterValue,
  orderedCollections
} from "../../../lib/filters"
import {
  renameCollection,
  setCollectionEnabled
} from "../../../lib/storage/collections"
import { removeFilter, setFilterEnabled } from "../../../lib/storage/filters"
import type { FilterType, StoredState } from "../../../types/filter"
import type { Save } from "../../types"
import { CollectionRemoval } from "./collection-removal"

const pageSize = 4
const individual = "individual"

export function RuleLibrary({
  state,
  save
}: {
  state: StoredState
  save: Save
}) {
  const [origin, setOrigin] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [newName, setNewName] = useState<string | null>(null)
  const optionsTrigger = useRef<HTMLButtonElement>(null)
  const [type, setType] = useState<FilterType>("keyword")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(0)
  const groups = orderedCollections(state.collections)
  const group = groups.find((item) => item.id === origin)
  const paused = group?.enabled === false
  const effectiveOrigin = group?.id ?? (origin === individual ? individual : "")
  const editing = group !== undefined && newName !== null
  useEffect(() => {
    if (editing) return () => optionsTrigger.current?.focus()
  }, [editing])
  function selectOrigin(id: string) {
    setOrigin(id)
    setPage(0)
    setConfirmDelete(false)
    setNewName(null)
  }
  const inOrigin = state.filters.filter(
    (rule) =>
      !effectiveOrigin || (rule.collectionId ?? individual) === effectiveOrigin
  )
  const search = normalizeFilterValue(query)
  const results = inOrigin.filter(
    (rule) =>
      rule.type === type && normalizeFilterValue(rule.value).includes(search)
  )
  const last = Math.max(0, Math.ceil(results.length / pageSize) - 1)
  const current = Math.min(page, last)
  const start = current * pageSize
  return (
    <section className="rule-library" aria-label="Buscar y gestionar filtros">
      <label htmlFor={editing ? "collection-name" : "origin"}>
        {editing ? "Nombre de la colección" : "Mostrar filtros de"}
      </label>
      {editing ? (
        <form
          className="row"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault()
              setNewName(null)
            }
          }}
          onSubmit={async (e) => {
            e.preventDefault()
            if (await save(() => renameCollection(group.id, newName)))
              setNewName(null)
          }}>
          <input
            id="collection-name"
            autoFocus
            required
            maxLength={MAX_COLLECTION_NAME_LENGTH}
            title={`Máximo ${MAX_COLLECTION_NAME_LENGTH} caracteres`}
            value={newName}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button>Guardar</button>
          <button type="button" onClick={() => setNewName(null)}>
            Cancelar
          </button>
        </form>
      ) : (
        <div className="row">
          <select
            id="origin"
            value={effectiveOrigin}
            onChange={(e) => selectOrigin(e.target.value)}>
            <option value="">Todas las colecciones e individuales</option>
            <option value={individual}>Filtros individuales</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            disabled={!group}
            menu={{
              items: [
                {
                  key: "rename",
                  icon: <EditOutlined />,
                  label: "Cambiar nombre"
                },
                {
                  key: "pause",
                  icon: paused ? <CaretRightFilled /> : <PauseOutlined />,
                  label: paused ? "Reanudar" : "Pausar"
                },
                {
                  key: "delete",
                  icon: <DeleteOutlined />,
                  label: "Eliminar",
                  danger: true
                }
              ],
              onClick: ({ key }) => {
                if (!group) return
                setConfirmDelete(key === "delete")
                if (key === "rename") setNewName(group.name)
                if (key === "pause")
                  save(() => setCollectionEnabled(group.id, paused))
              }
            }}>
            <Button
              ref={optionsTrigger}
              className="collection-options"
              size="small"
              shape="circle"
              data-paused={paused}
              disabled={!group}
              aria-haspopup="menu"
              aria-label={
                group
                  ? `Opciones de la colección ${group.name}${paused ? ", en pausa" : ""}`
                  : "Opciones de la colección"
              }
              title={
                group
                  ? "Opciones de la colección"
                  : "Elige una colección para ver sus opciones"
              }
              icon={<SettingOutlined />}
            />
          </Dropdown>
        </div>
      )}
      {group && confirmDelete && (
        <CollectionRemoval
          group={group}
          state={state}
          save={save}
          onCancel={() => setConfirmDelete(false)}
          onRemoved={() => selectOrigin("")}
        />
      )}
      <label htmlFor="saved-search">Buscar entre los filtros guardados</label>
      <input
        id="saved-search"
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setPage(0)
        }}
        placeholder="Palabra o nombre del canal"
      />
      <div className="row library-tools">
        <div className="types" role="group" aria-label="Tipo de regla">
          {(["keyword", "channel"] as const).map((kind) => (
            <button
              key={kind}
              aria-pressed={kind === type}
              onClick={() => {
                setType(kind)
                setPage(0)
              }}>
              {kind === "keyword" ? "Palabras" : "Canales"}{" "}
              <span className="type-count">
                {inOrigin.filter((r) => r.type === kind).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <ul className="rules">
        {results.slice(start, start + pageSize).map((rule) => {
          const group = groups.find((g) => g.id === rule.collectionId)
          const collectionPaused = group?.enabled === false
          return (
            <li key={rule.id} className="row">
              <div className="rule-name">
                <strong>{rule.value}</strong>
                <small>
                  {group?.name ?? "Individual"}
                  {collectionPaused
                    ? " · Colección en pausa"
                    : !rule.enabled && " · Filtro pausado"}
                </small>
              </div>
              <button
                disabled={collectionPaused}
                aria-label={
                  collectionPaused
                    ? `${rule.value} en pausa por la colección`
                    : `${rule.enabled ? "Pausar" : "Reanudar"} ${rule.value}`
                }
                onClick={() =>
                  save(() => setFilterEnabled(rule.id, !rule.enabled))
                }>
                {collectionPaused
                  ? "En pausa"
                  : rule.enabled
                    ? "Pausar"
                    : "Reanudar"}
              </button>
              <button
                aria-label={`Quitar ${rule.value} de ${group?.name ?? "Individuales"}`}
                onClick={() => save(() => removeFilter(rule.id))}>
                Quitar
              </button>
            </li>
          )
        })}
      </ul>
      {!results.length && (
        <p role="status">
          {query
            ? "No se encontraron filtros guardados con ese texto."
            : "Todavía no guardaste filtros de este tipo."}
        </p>
      )}
      {!!results.length && (
        <nav className="row pager" aria-label="Páginas de filtros">
          <small aria-live="polite">
            {start + 1}–{Math.min(start + pageSize, results.length)} de{" "}
            {results.length}
          </small>
          <button disabled={current === 0} onClick={() => setPage(current - 1)}>
            Anterior
          </button>
          <button
            disabled={current === last}
            onClick={() => setPage(current + 1)}>
            Siguiente ›
          </button>
        </nav>
      )}
    </section>
  )
}
