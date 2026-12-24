import { removeCollection } from "../../../lib/storage/collections"
import type { FilterCollection, StoredState } from "../../../types/filter"
import type { Save } from "../../types"

export function CollectionRemoval({
  group,
  state,
  save,
  onCancel,
  onRemoved
}: {
  group: FilterCollection
  state: StoredState
  save: Save
  onCancel: () => void
  onRemoved: () => void
}) {
  const rules = state.filters.filter((rule) => rule.collectionId === group.id)
  const words = rules.filter((rule) => rule.type === "keyword").length
  const channels = rules.length - words
  const content = [
    words && `${words} ${words === 1 ? "palabra" : "palabras"}`,
    channels && `${channels} ${channels === 1 ? "canal" : "canales"}`
  ]
    .filter(Boolean)
    .join(" y ")
  return (
    <div className="row collection-removal">
      <span role="status">
        ¿Eliminar «{group.name}»{content && ` con ${content}`}?
      </span>
      <button type="button" onClick={onCancel}>
        Cancelar
      </button>
      <button
        type="button"
        onClick={async () => {
          if (
            await save(() =>
              removeCollection(group.id, { onlyIfEmpty: !rules.length })
            )
          )
            onRemoved()
        }}>
        Eliminar
      </button>
    </div>
  )
}
