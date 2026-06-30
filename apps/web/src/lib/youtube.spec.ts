import { describe, expect, it } from 'vitest'
import { extractYoutubeChannelId, normalizeYoutubeChannelInput } from '@/lib/youtube'

describe('extractYoutubeChannelId', () => {
  it('extracts a raw youtube channel id', () => {
    expect(extractYoutubeChannelId('UCabc123def456')).toBe('UCabc123def456')
  })

  it('extracts the id from a youtube channel url', () => {
    expect(extractYoutubeChannelId('https://www.youtube.com/channel/UCabc123def456')).toBe(
      'UCabc123def456',
    )
  })

  it('extracts the id from a youtube rss url', () => {
    expect(
      extractYoutubeChannelId(
        'https://www.youtube.com/feeds/videos.xml?channel_id=UCabc123def456',
      ),
    ).toBe('UCabc123def456')
  })
})

describe('normalizeYoutubeChannelInput', () => {
  it('returns the youtube channel id when it can be extracted locally', () => {
    expect(normalizeYoutubeChannelInput('https://www.youtube.com/channel/UCabc123def456')).toBe(
      'UCabc123def456',
    )
  })

  it('normalizes a raw handle', () => {
    expect(normalizeYoutubeChannelInput('@OpenAI')).toBe('@OpenAI')
  })

  it('normalizes a youtube handle url', () => {
    expect(normalizeYoutubeChannelInput('https://youtube.com/@OpenAI/')).toBe(
      'https://www.youtube.com/@OpenAI',
    )
  })

  it('rejects unsupported input', () => {
    expect(normalizeYoutubeChannelInput('https://example.com/channel')).toBeNull()
  })
})
