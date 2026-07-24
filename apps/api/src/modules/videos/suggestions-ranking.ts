export type RawSuggestionRow = {
  id: number
  youtube_id: string
  channel_id: number | null
  channel_name: string
  channel_avatar_url: string | null
  channel_youtube_id: string | null
  title: string
  description: string | null
  published_at: Date
  duration: number | null
  view_count: number | null
  is_hidden: boolean
  is_short: boolean
  is_live: boolean
  watched_at: Date | null
  saved_position: number | null
  created_at: Date
}

export type RawCategoryRow = RawSuggestionRow & { suggestion_category_id: number }

export const SUGGESTIONS_LIMIT = 20

const SUGGESTIONS_PRIORITY_HEAD = 5

const SUGGESTIONS_OTHER_CHANNEL_CAP = 2

const SUGGESTIONS_CHANNEL_TARGET = 10

const SUGGESTIONS_CATEGORY_QUOTA = 6

const SUGGESTIONS_OTHER_TARGET_WITH_CATEGORIES = 4

export function stableUniform(seed: number, id: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ id ^ (h >>> 13), 0xc2b2ae35)
  h = (h ^ (h >>> 16)) >>> 0
  return (h + 0.5) / 4294967296
}

export function orderBySeed<T extends { id: number }>(items: T[], seed: number): T[] {
  return [...items].sort((a, b) => stableUniform(seed, a.id) - stableUniform(seed, b.id))
}

function recencyWeight(row: RawSuggestionRow): number {
  const ageDays = Math.max(0, Date.now() - row.published_at.getTime()) / 86_400_000
  return 1 / (1 + ageDays)
}

function isResumable(row: RawSuggestionRow): boolean {
  return row.saved_position !== null && row.saved_position > 0
}

export function isDemoted(row: RawSuggestionRow): boolean {
  return row.watched_at !== null
}

export function sampleByRecency(rows: RawSuggestionRow[], seed: number): RawSuggestionRow[] {
  return [...rows]
    .map((row) => ({ row, key: Math.pow(stableUniform(seed, row.id), 1 / recencyWeight(row)) }))
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.row)
}

export function pickFromBucket(
  rows: RawSuggestionRow[],
  count: number,
  seed: number,
  maxPerChannel?: number,
): RawSuggestionRow[] {
  if (count <= 0) return []
  const resume = rows.filter(isResumable)
  const rest = sampleByRecency(
    rows.filter((r) => !isResumable(r)),
    seed,
  )
  const ordered = [...resume, ...rest]

  const perChannel = new Map<number, number>()
  const picked: RawSuggestionRow[] = []
  const overflow: RawSuggestionRow[] = []
  for (const row of ordered) {
    if (picked.length >= count) break
    if (maxPerChannel !== undefined && row.channel_id !== null) {
      const used = perChannel.get(row.channel_id) ?? 0
      if (used >= maxPerChannel) {
        overflow.push(row)
        continue
      }
      perChannel.set(row.channel_id, used + 1)
    }
    picked.push(row)
  }
  for (const row of overflow) {
    if (picked.length >= count) break
    picked.push(row)
  }
  return picked
}

export function allocateCategoryQuota(
  categoryCount: number,
  quota = SUGGESTIONS_CATEGORY_QUOTA,
): number[] {
  if (categoryCount <= 0) return []
  return Array.from({ length: categoryCount }, (_, i) => {
    const base = Math.floor(quota / categoryCount)
    return base + (i < quota % categoryCount ? 1 : 0)
  })
}

export function assembleDefaultSuggestions(params: {
  channelRows: RawSuggestionRow[]
  otherRows: RawSuggestionRow[]
  categoryRows: RawCategoryRow[]
  categories: { id: number }[]
  seed: number
  displaySeed: number
}): RawSuggestionRow[] {
  const { channelRows, otherRows, categoryRows, categories, seed, displaySeed } = params

  const perCategoryRows = categories.map((cat) =>
    categoryRows.filter((r) => r.suggestion_category_id === cat.id),
  )

  const hasCategories = categories.length > 0
  const channelTarget = SUGGESTIONS_CHANNEL_TARGET
  const otherTarget = hasCategories
    ? SUGGESTIONS_OTHER_TARGET_WITH_CATEGORIES
    : SUGGESTIONS_LIMIT - SUGGESTIONS_CHANNEL_TARGET

  const channelFresh = channelRows.filter((r) => !isDemoted(r))
  const otherFresh = otherRows.filter((r) => !isDemoted(r))

  const perCategory = allocateCategoryQuota(categories.length)

  const seen = new Set<number>()
  const categoryPicks: RawSuggestionRow[] = []
  const categoryLeftovers: RawSuggestionRow[] = []
  const categoryDemoted: RawSuggestionRow[] = []
  perCategoryRows.forEach((catRows, i) => {
    const fresh = catRows.filter((r) => !isDemoted(r) && !seen.has(r.id))
    fresh.forEach((r) => seen.add(r.id))
    const picks = pickFromBucket(fresh, perCategory[i], seed)
    const pickIds = new Set(picks.map((r) => r.id))
    categoryPicks.push(...picks)
    categoryLeftovers.push(...fresh.filter((r) => !pickIds.has(r.id)))
    catRows
      .filter((r) => isDemoted(r) && !seen.has(r.id))
      .forEach((r) => {
        seen.add(r.id)
        categoryDemoted.push(r)
      })
  })

  const channelPicks = pickFromBucket(channelFresh, channelTarget, seed)
  const otherPicks = pickFromBucket(otherFresh, otherTarget, seed, SUGGESTIONS_OTHER_CHANNEL_CAP)
  const pickedIds = new Set([...channelPicks, ...categoryPicks, ...otherPicks].map((r) => r.id))

  const picked = [...channelPicks, ...categoryPicks, ...otherPicks]
  const leftovers = [
    ...channelFresh.filter((r) => !pickedIds.has(r.id)),
    ...categoryLeftovers,
    ...otherFresh.filter((r) => !pickedIds.has(r.id)),
  ]
  const selected = [...picked, ...leftovers].slice(0, SUGGESTIONS_LIMIT)

  const otherIds = new Set(otherFresh.map((r) => r.id))
  const priorityFresh = orderBySeed(
    selected.filter((r) => !otherIds.has(r.id)),
    displaySeed,
  )
  const otherSelected = orderBySeed(
    selected.filter((r) => otherIds.has(r.id)),
    displaySeed,
  )

  const head = [...priorityFresh, ...otherSelected].slice(0, SUGGESTIONS_PRIORITY_HEAD)
  const headIds = new Set(head.map((r) => r.id))
  const tail = orderBySeed(
    [...priorityFresh, ...otherSelected].filter((r) => !headIds.has(r.id)),
    displaySeed,
  )
  const fresh = [...head, ...tail]

  if (fresh.length < SUGGESTIONS_LIMIT) {
    const demoted = orderBySeed(
      [...channelRows.filter(isDemoted), ...categoryDemoted, ...otherRows.filter(isDemoted)],
      displaySeed,
    )
    return [...fresh, ...demoted.slice(0, SUGGESTIONS_LIMIT - fresh.length)]
  }
  return fresh
}
