import { useState } from "react"

import { normalizeFilterValue, orderedCollections } from "../../../lib/filters"
import {
  removeCollection,
  setCollectionEnabled
} from "../../../lib/storage/collections"
import { removeFilter, setFilterEnabled } from "../../../lib/storage/filters"
import type { FilterType, StoredState } from "../../../types/filter"
import type { Save } from "../../types"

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
  const [type, setType] = useState<FilterType>("keyword")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(0)
  const groups = orderedCollections(state.collections)
  const group = groups.find((item) => item.id === origin)
  const pauseLabel = group?.enabled === false ? "Reanudar" : "Pausar"
  const effectiveOrigin = group?.id ?? (origin === individual ? individual : "")
  function selectOrigin(id: string) {
    setOrigin(id)
    setPage(0)
    setConfirmDelete(false)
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
      <label htmlFor="origin">Mostrar filtros de</label>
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
        <button
          className="collection-pause"
          type="button"
          disabled={!group}
          data-paused={group?.enabled === false}
          aria-label={
            group ? `${pauseLabel} colección ${group.name}` : undefined
          }
          title={
            group
              ? `${pauseLabel} colección`
              : "Elige una colección para pausarla"
          }
          onClick={() => {
            if (group)
              save(() => setCollectionEnabled(group.id, !group.enabled))
          }}>
          {pauseLabel}
        </button>
        <button
          type="button"
          disabled={!group}
          aria-label={group ? `Eliminar colección ${group.name}` : undefined}
          title={
            group ? "Eliminar colección" : "Elige una colección para eliminarla"
          }
          onClick={() => setConfirmDelete(true)}>
          Eliminar
        </button>
      </div>
      {group && confirmDelete && (
        <div className="row collection-removal">
          <span role="status">
            ¿Eliminar «{group.name}»{inOrigin.length ? " con sus filtros" : ""}?
          </span>
          <button onClick={() => setConfirmDelete(false)}>Cancelar</button>
          <button
            onClick={async () => {
              if (
                await save(() =>
                  removeCollection(group.id, { onlyIfEmpty: !inOrigin.length })
                )
              )
                selectOrigin("")
            }}>
            Eliminar
          </button>
        </div>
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
              {kind === "keyword" ? "Palabras" : "Canales"} ·{" "}
              {inOrigin.filter((r) => r.type === kind).length}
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
