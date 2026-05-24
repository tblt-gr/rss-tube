import { describe, expect, it } from 'vitest'
import { VideoListQuerySchema } from './video.schema'

describe('VideoListQuerySchema', () => {
  it('parses boolean query strings without treating false as true', () => {
    const query = VideoListQuerySchema.parse({
      page: '1',
      limit: '30',
      includeHidden: 'true',
      includeMuted: 'true',
      hideWatched: 'false',
      hideShorts: 'false',
      hideLive: 'false',
    })

    expect(query).toMatchObject({
      includeHidden: true,
      includeMuted: true,
      hideWatched: false,
      hideShorts: false,
      hideLive: false,
    })
  })
})
