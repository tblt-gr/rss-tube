import { describe, expect, it } from 'vitest'
import {
  allocateCategoryQuota,
  assembleDefaultSuggestions,
  isDemoted,
  orderBySeed,
  pickFromBucket,
  sampleByRecency,
  stableUniform,
  SUGGESTIONS_LIMIT,
} from '@modules/videos/suggestions-ranking'
import type { RawCategoryRow, RawSuggestionRow } from '@modules/videos/video-row.types'

function makeRow(overrides: Partial<RawSuggestionRow> = {}): RawSuggestionRow {
  return {
    id: 1,
    youtube_id: 'vid1234567',
    channel_id: 20,
    channel_name: 'Channel',
    channel_avatar_url: null,
    channel_youtube_id: 'UCx',
    title: 'Title',
    description: null,
    published_at: new Date('2024-01-01'),
    duration: null,
    view_count: null,
    is_hidden: false,
    is_short: false,
    is_live: false,
    watched_at: null,
    saved_position: null,
    created_at: new Date('2024-01-01'),
    ...overrides,
  }
}

function makeRows(start: number, count: number, overrides: Partial<RawSuggestionRow> = {}) {
  return Array.from({ length: count }, (_, i) => makeRow({ id: start + i, ...overrides }))
}

function makeCatRows(start: number, count: number, categoryId: number): RawCategoryRow[] {
  return Array.from({ length: count }, (_, i) => ({
    ...makeRow({ id: start + i }),
    suggestion_category_id: categoryId,
  }))
}

describe('stableUniform', () => {
  it('returns a value in the [0, 1) range', () => {
    for (let id = 0; id < 100; id++) {
      const v = stableUniform(42, id)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('is deterministic for the same seed and id', () => {
    expect(stableUniform(7, 123)).toBe(stableUniform(7, 123))
  })

  it('varies with the seed', () => {
    expect(stableUniform(1, 5)).not.toBe(stableUniform(2, 5))
  })
})

describe('orderBySeed', () => {
  it('does not mutate the input array', () => {
    const input = makeRows(1, 5)
    const snapshot = input.map((r) => r.id)
    orderBySeed(input, 99)
    expect(input.map((r) => r.id)).toEqual(snapshot)
  })

  it('produces a stable order for a given seed', () => {
    const input = makeRows(1, 10)
    expect(orderBySeed(input, 5).map((r) => r.id)).toEqual(orderBySeed(input, 5).map((r) => r.id))
  })

  it('reorders (does not keep natural order) for a mixing seed', () => {
    const input = makeRows(1, 10)
    const ordered = orderBySeed(input, 5).map((r) => r.id)
    expect(new Set(ordered)).toEqual(new Set(input.map((r) => r.id)))
    expect(ordered).not.toEqual(input.map((r) => r.id))
  })
})

describe('sampleByRecency', () => {
  it('keeps every row', () => {
    const rows = makeRows(1, 8)
    expect(new Set(sampleByRecency(rows, 3).map((r) => r.id))).toEqual(
      new Set(rows.map((r) => r.id)),
    )
  })

  it('is deterministic for a given seed', () => {
    const rows = makeRows(1, 8)
    expect(sampleByRecency(rows, 3).map((r) => r.id)).toEqual(
      sampleByRecency(rows, 3).map((r) => r.id),
    )
  })
})

describe('isDemoted', () => {
  it('is true when watched_at is set', () => {
    expect(isDemoted(makeRow({ watched_at: new Date() }))).toBe(true)
  })

  it('is false when watched_at is null', () => {
    expect(isDemoted(makeRow({ watched_at: null }))).toBe(false)
  })
})

describe('pickFromBucket', () => {
  it('returns an empty array when count is zero or negative', () => {
    expect(pickFromBucket(makeRows(1, 5), 0, 1)).toEqual([])
    expect(pickFromBucket(makeRows(1, 5), -3, 1)).toEqual([])
  })

  it('picks at most count rows', () => {
    expect(pickFromBucket(makeRows(1, 10), 4, 1)).toHaveLength(4)
  })

  it('always places resumable rows first', () => {
    const rows = [...makeRows(1, 5), makeRow({ id: 900, saved_position: 42 })]
    const picked = pickFromBucket(rows, 3, 1)
    expect(picked[0].id).toBe(900)
  })

  it('caps rows per channel and backfills from overflow', () => {
    const rows = [...makeRows(100, 4, { channel_id: 20 }), ...makeRows(200, 4, { channel_id: 21 })]
    const picked = pickFromBucket(rows, 8, 1, 2)
    const perChannel = (id: number) => picked.filter((r) => r.channel_id === id).length
    expect(picked).toHaveLength(8)
    expect(perChannel(20)).toBe(4)
    expect(perChannel(21)).toBe(4)
  })

  it('backfills from overflow past the per-channel cap to reach the count', () => {
    const rows = makeRows(100, 10, { channel_id: 20 })
    const picked = pickFromBucket(rows, 3, 1, 2)
    expect(picked).toHaveLength(3)
    expect(picked.every((r) => r.channel_id === 20)).toBe(true)
  })

  it('does not apply the cap to rows without a channel', () => {
    const rows = makeRows(100, 5, { channel_id: null })
    expect(pickFromBucket(rows, 5, 1, 2)).toHaveLength(5)
  })
})

describe('allocateCategoryQuota', () => {
  it('returns an empty array for zero categories', () => {
    expect(allocateCategoryQuota(0)).toEqual([])
  })

  it('gives the whole quota to a single category', () => {
    expect(allocateCategoryQuota(1)).toEqual([6])
  })

  it('divides the quota evenly and distributes the remainder to the first buckets', () => {
    expect(allocateCategoryQuota(3)).toEqual([2, 2, 2])
    expect(allocateCategoryQuota(4)).toEqual([2, 2, 1, 1])
  })

  it('honours a custom quota', () => {
    expect(allocateCategoryQuota(2, 5)).toEqual([3, 2])
  })
})

describe('assembleDefaultSuggestions', () => {
  const base = { seed: 1, displaySeed: 1 ^ 0x7f4a1c3b }

  it('splits channel and other evenly when no categories exist', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: makeRows(300, 20),
      categoryRows: [],
      categories: [],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(SUGGESTIONS_LIMIT)
    expect(ids.filter((id) => id < 200)).toHaveLength(10)
    expect(ids.filter((id) => id >= 300)).toHaveLength(10)
  })

  it('mixes channel, category and other buckets with their quotas', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: makeRows(300, 20),
      categoryRows: makeCatRows(200, 20, 5),
      categories: [{ id: 5 }],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(SUGGESTIONS_LIMIT)
    expect(ids.filter((id) => id >= 100 && id < 200)).toHaveLength(10)
    expect(ids.filter((id) => id >= 200 && id < 300)).toHaveLength(6)
    expect(ids.filter((id) => id >= 300 && id < 400)).toHaveLength(4)
  })

  it('divides the category quota across multiple categories', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: makeRows(500, 20),
      categoryRows: [
        ...makeCatRows(200, 5, 5),
        ...makeCatRows(300, 5, 6),
        ...makeCatRows(400, 5, 7),
      ],
      categories: [{ id: 5 }, { id: 6 }, { id: 7 }],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids.filter((id) => id >= 200 && id < 300)).toHaveLength(2)
    expect(ids.filter((id) => id >= 300 && id < 400)).toHaveLength(2)
    expect(ids.filter((id) => id >= 400 && id < 500)).toHaveLength(2)
  })

  it('redistributes slots when a bucket is short and never duplicates', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: makeRows(300, 20),
      categoryRows: [],
      categories: [{ id: 5 }],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(SUGGESTIONS_LIMIT)
    expect(new Set(ids).size).toBe(SUGGESTIONS_LIMIT)
  })

  it('keeps other-bucket videos out of the first five when the head is full', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: makeRows(300, 20),
      categoryRows: makeCatRows(200, 20, 5),
      categories: [{ id: 5 }],
      ...base,
    })
    const firstFive = rows.slice(0, 5).map((r) => r.id)
    expect(firstFive.every((id) => id < 300)).toBe(true)
  })

  it('allows other videos in the first five when channel and category are too few', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: [makeRow({ id: 100 })],
      otherRows: makeRows(300, 20),
      categoryRows: [],
      categories: [],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toContain(100)
    expect(ids.slice(0, 5).some((id) => id >= 300)).toBe(true)
  })

  it('falls back to demoted (watched) videos when fresh ones run out', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: [makeRow({ id: 100 }), makeRow({ id: 900, watched_at: new Date() })],
      otherRows: [],
      categoryRows: [],
      categories: [],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(2)
    expect(ids).toEqual(expect.arrayContaining([100, 900]))
  })

  it('pads demoted category videos in when fresh ones run out', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: [],
      otherRows: [],
      categoryRows: [
        ...makeCatRows(200, 2, 5),
        { ...makeRow({ id: 900, watched_at: new Date() }), suggestion_category_id: 5 },
      ],
      categories: [{ id: 5 }],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(3)
    expect(ids).toEqual(expect.arrayContaining([200, 201, 900]))
  })

  it('excludes watched videos when enough fresh ones exist', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: [...makeRows(100, 10), makeRow({ id: 900, watched_at: new Date() })],
      otherRows: makeRows(300, 10),
      categoryRows: [],
      categories: [],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids).toHaveLength(SUGGESTIONS_LIMIT)
    expect(ids).not.toContain(900)
  })

  it('produces a stable, non-sorted order for a given seed', () => {
    const params = {
      channelRows: makeRows(100, 5),
      otherRows: [] as RawSuggestionRow[],
      categoryRows: [] as RawCategoryRow[],
      categories: [] as { id: number }[],
      ...base,
    }
    const first = assembleDefaultSuggestions(params).map((r) => r.id)
    const second = assembleDefaultSuggestions(params).map((r) => r.id)
    expect(new Set(first)).toEqual(new Set([100, 101, 102, 103, 104]))
    expect(first).not.toEqual([100, 101, 102, 103, 104])
    expect(second).toEqual(first)
  })

  it('always includes partially watched videos in their bucket picks', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: [...makeRows(100, 19), makeRow({ id: 900, saved_position: 50 })],
      otherRows: makeRows(300, 20),
      categoryRows: [],
      categories: [],
      ...base,
    })
    expect(rows.map((r) => r.id)).toContain(900)
  })

  it('caps other-bucket picks per channel', () => {
    const rows = assembleDefaultSuggestions({
      channelRows: makeRows(100, 20),
      otherRows: [
        ...makeRows(300, 10, { channel_id: 20 }),
        ...makeRows(310, 10, { channel_id: 21 }),
      ],
      categoryRows: makeCatRows(200, 20, 5),
      categories: [{ id: 5 }],
      ...base,
    })
    const ids = rows.map((r) => r.id)
    expect(ids.filter((id) => id >= 300 && id < 310)).toHaveLength(2)
    expect(ids.filter((id) => id >= 310 && id < 320)).toHaveLength(2)
  })
})
