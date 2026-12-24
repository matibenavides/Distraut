import type { StoredState, VideoMetadata } from "../types/filter"
import { normalizeFilterValue } from "./filters"
import { isConcentrating } from "./session"


export function createVideoMatcher(
  state: StoredState
): (video: VideoMetadata) => boolean {
  const keywords = new Set<string>()
  const channels = new Set<string>()
  if (state.enabled && (!state.session || isConcentrating(state.session))) {
    const active = new Set(
      state.collections?.filter((group) => group.enabled).map(({ id }) => id)
    )
    for (const { type, value, enabled, collectionId } of state.filters) {
      if (!enabled || (collectionId && !active.has(collectionId))) continue
      const normalized = normalizeFilterValue(value)
      if (normalized) (type === "keyword" ? keywords : channels).add(normalized)
    }
  }
  const fragments = [...keywords]

  return ({ title, channelName }) => {
    if (channels.size && channelName !== undefined)
      if (channels.has(normalizeFilterValue(channelName))) return true
    if (!fragments.length || title === undefined) return false
    const normalized = normalizeFilterValue(title)
    return fragments.some((fragment) => normalized.includes(fragment))
  }
}
