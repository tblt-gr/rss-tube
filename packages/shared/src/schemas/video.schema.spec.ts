import { describe, expect, it } from 'vitest'
import { VideoListQuerySchema, VideoSuggestionsQuerySchema } from './video.schema'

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

describe('VideoSuggestionsQuerySchema', () => {
  it('parses an empty query', () => {
    expect(VideoSuggestionsQuerySchema.parse({})).toEqual({})
  })

  it('coerces categoryId and accepts a category source', () => {
    expect(VideoSuggestionsQuerySchema.parse({ source: 'category', categoryId: '5' })).toEqual({
      source: 'category',
      categoryId: 5,
    })
  })

  it('accepts a channel source without categoryId', () => {
    expect(VideoSuggestionsQuerySchema.parse({ source: 'channel' })).toEqual({ source: 'channel' })
  })

  it('rejects a category source without categoryId', () => {
    expect(VideoSuggestionsQuerySchema.safeParse({ source: 'category' }).success).toBe(false)
  })

  it('accepts a resume source', () => {
    expect(VideoSuggestionsQuerySchema.parse({ source: 'resume' })).toEqual({ source: 'resume' })
  })

  it('parses excludeIds from a comma-separated string', () => {
    expect(VideoSuggestionsQuerySchema.parse({ excludeIds: '1,2,3' })).toEqual({
      excludeIds: [1, 2, 3],
    })
  })

  it('rejects a malformed excludeIds string', () => {
    expect(VideoSuggestionsQuerySchema.safeParse({ excludeIds: '1,abc' }).success).toBe(false)
  })
})
