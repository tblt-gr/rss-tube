import { describe, expect, it } from 'vitest'
import { AppDumpSchema } from './data.schema'

const baseDump = {
  version: '1',
  exportedAt: '2024-01-01T00:00:00.000Z',
  settings: {},
  categories: [],
  globalFilters: [],
  playlists: [],
}

describe('AppDumpSchema', () => {
  it('rejects imported channels without a YouTube id', () => {
    const result = AppDumpSchema.safeParse({
      ...baseDump,
      channels: [
        {
          name: 'Invalid Channel',
          youtubeId: '',
          avatarUrl: null,
          categoryName: null,
          muted: false,
          filterShorts: false,
          filterLive: false,
          lastFetchedAt: null,
          filters: [],
        },
      ],
    })

    expect(result.success).toBe(false)
  })

  it('accepts imported channels with a YouTube id', () => {
    const result = AppDumpSchema.safeParse({
      ...baseDump,
      channels: [
        {
          name: 'Valid Channel',
          youtubeId: 'UCvalid',
          avatarUrl: null,
          categoryName: null,
          muted: false,
          filterShorts: false,
          filterLive: false,
          lastFetchedAt: null,
          filters: [],
        },
      ],
    })

    expect(result.success).toBe(true)
  })

  it('rejects a dump whose collection cardinality exceeds the cap', () => {
    const overCap = Array.from({ length: 5_001 }, (_, i) => ({
      name: `Category ${i}`,
      position: i,
      muted: false,
    }))
    const result = AppDumpSchema.safeParse({
      ...baseDump,
      channels: [],
      categories: overCap,
    })

    expect(result.success).toBe(false)
  })
})

describe('filter enabled state in dumps', () => {
  const dumpWith = (extra: { isEnabled?: boolean }) =>
    AppDumpSchema.parse({
      ...baseDump,
      channels: [
        {
          name: 'Channel',
          youtubeId: 'UCvalid',
          avatarUrl: null,
          muted: false,
          lastFetchedAt: null,
          filters: [{ field: 'TITLE', mode: 'BLACKLIST', expressions: ['ads'], ...extra }],
        },
      ],
      globalFilters: [{ field: 'TITLE', expressions: ['spam'], ...extra }],
    })

  it('imports filters of older v1 dumps as enabled', () => {
    const dump = dumpWith({})

    expect(dump.channels[0].filters[0].isEnabled).toBe(true)
    expect(dump.globalFilters[0].isEnabled).toBe(true)
  })

  it('preserves a disabled state', () => {
    const dump = dumpWith({ isEnabled: false })

    expect(dump.channels[0].filters[0].isEnabled).toBe(false)
    expect(dump.globalFilters[0].isEnabled).toBe(false)
  })
})
