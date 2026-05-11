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
  it('rejects imported channels without a YouTube id or RSS channel id', () => {
    const result = AppDumpSchema.safeParse({
      ...baseDump,
      channels: [
        {
          name: 'Invalid Channel',
          rssUrl: 'https://example.com/feed.xml',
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

  it('accepts imported channels with an RSS channel id', () => {
    const result = AppDumpSchema.safeParse({
      ...baseDump,
      channels: [
        {
          name: 'Valid Channel',
          rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCvalid',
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
})
