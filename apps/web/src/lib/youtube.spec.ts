import { describe, expect, it } from 'vitest'
import {
  extractYoutubeChannelId,
  normalizeYoutubeChannelInput,
  parseYoutubeLink,
} from '@/lib/youtube'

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
      extractYoutubeChannelId('https://www.youtube.com/feeds/videos.xml?channel_id=UCabc123def456'),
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

  it.each([
    ['https://www.youtube.com/c/SomeName', 'https://www.youtube.com/c/SomeName'],
    ['https://youtube.com/user/SomeName/videos', 'https://www.youtube.com/user/SomeName'],
    ['@José', '@José'],
    ['https://www.youtube.com/@José', 'https://www.youtube.com/@Jos%C3%A9'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeYoutubeChannelInput(input)).toBe(expected)
  })

  it('rejects unsupported input', () => {
    expect(normalizeYoutubeChannelInput('https://example.com/channel')).toBeNull()
  })
})

const VIDEO_ID = 'sUyvIWCTXpI'
const CHANNEL_ID = 'UCRCCAnVyzDTcqNYh0pDcq7Q'

const video = (startSeconds: number | null = null) => ({
  kind: 'video',
  youtubeId: VIDEO_ID,
  startSeconds,
})

describe('parseYoutubeLink', () => {
  it.each([
    `https://www.youtube.com/watch?v=${VIDEO_ID}`,
    `http://youtube.com/watch?v=${VIDEO_ID}`,
    `https://m.youtube.com/watch?v=${VIDEO_ID}`,
    `https://music.youtube.com/watch?v=${VIDEO_ID}`,
    `https://www.youtube.com/watch/?v=${VIDEO_ID}`,
    `https://www.youtube.com/watch?v=${VIDEO_ID}&list=PL123&si=abc&feature=share&pp=x`,
    `https://youtu.be/${VIDEO_ID}`,
    `https://youtu.be/${VIDEO_ID}/?si=abc`,
    `https://www.youtube.com/shorts/${VIDEO_ID}`,
    `https://m.youtube.com/shorts/${VIDEO_ID}/`,
    `https://www.youtube.com/live/${VIDEO_ID}?feature=share`,
    `https://www.youtube.com/embed/${VIDEO_ID}`,
    `https://youtube-nocookie.com/embed/${VIDEO_ID}`,
    `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
  ])('recognizes the video link %s', (url) => {
    expect(parseYoutubeLink(url)).toEqual(video())
  })

  it.each([
    [`https://www.youtube.com/watch?v=${VIDEO_ID}&t=90`, 90],
    [`https://www.youtube.com/watch?v=${VIDEO_ID}&t=90s`, 90],
    [`https://www.youtube.com/watch?v=${VIDEO_ID}&t=1m30s`, 90],
    [`https://www.youtube.com/watch?v=${VIDEO_ID}#t=1m30s`, 90],
    [`https://youtu.be/${VIDEO_ID}?t=1h2m3s`, 3723],
    [`https://youtu.be/${VIDEO_ID}?t=2m`, 120],
    [`https://youtu.be/${VIDEO_ID}?t=1h5s`, 3605],
    [`https://youtu.be/${VIDEO_ID}?t=1h`, 3600],
    [`https://www.youtube.com/live/${VIDEO_ID}?t=45`, 45],
    [`https://www.youtube.com/embed/${VIDEO_ID}?start=90`, 90],
    [`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?start=90`, 90],
  ])('reads the start offset of %s', (url, startSeconds) => {
    expect(parseYoutubeLink(url)).toEqual(video(startSeconds))
  })

  it.each(['0', '0s', '0h0m', '-5', 'abc', '', '1s2m', '1.5', '90x'])(
    'ignores the unusable offset "%s"',
    (offset) => {
      expect(parseYoutubeLink(`https://youtu.be/${VIDEO_ID}?t=${offset}`)).toEqual(video())
    },
  )

  it('carries no offset for shorts', () => {
    expect(parseYoutubeLink(`https://www.youtube.com/shorts/${VIDEO_ID}?t=90`)).toEqual(video())
  })

  it.each(['', '/', '/videos', '/shorts', '/streams', '/playlists', '/featured', '/about'])(
    'recognizes a channel id link with suffix "%s"',
    (suffix) => {
      expect(parseYoutubeLink(`https://www.youtube.com/channel/${CHANNEL_ID}${suffix}`)).toEqual({
        kind: 'channel',
        youtubeChannelId: CHANNEL_ID,
      })
    },
  )

  it.each([
    ['https://www.youtube.com/@MatthieuLouvet', '@MatthieuLouvet'],
    ['https://www.youtube.com/@Jos%C3%A9', '@Jos%C3%A9'],
    ['http://youtube.com/@Matthieu.Louvet-2/', '@Matthieu.Louvet-2'],
    ['https://m.youtube.com/@handle/videos?view=0#top', '@handle'],
    ['https://www.youtube.com/@handle/community', '@handle'],
    ['https://www.youtube.com/c/SomeName', 'c/SomeName'],
    ['https://www.youtube.com/c/SomeName/featured', 'c/SomeName'],
    ['https://www.youtube.com/user/SomeName?si=abc', 'user/SomeName'],
    ['https://www.youtube.com/user/SomeName/videos/', 'user/SomeName'],
  ])('normalizes the channel url %s', (url, path) => {
    expect(parseYoutubeLink(url)).toEqual({
      kind: 'channelUrl',
      url: `https://www.youtube.com/${path}`,
    })
  })

  it.each([
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/hashtag/music',
    'https://www.youtube.com/results?search_query=x',
    'https://www.youtube.com/feed/subscriptions',
    'https://www.youtube.com/',
    'https://www.youtube.com/SomeName',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/watch?v=short',
    `https://www.youtube.com/watch?v=${VIDEO_ID}x`,
    'https://youtu.be/abc',
    `https://youtu.be/${VIDEO_ID}/extra`,
    `https://www.youtube.com/shorts/${VIDEO_ID}/extra`,
    'https://www.youtube.com/embed/videoseries?list=PL123',
    `https://www.youtube.com/embed/live_stream?channel=${CHANNEL_ID}`,
    `https://music.youtube.com/shorts/${VIDEO_ID}`,
    `https://music.youtube.com/channel/${CHANNEL_ID}`,
    'https://youtu.be/@handle',
    `https://www.youtube-nocookie.com/watch?v=${VIDEO_ID}`,
    'https://www.youtube.com/channel/abc',
    'https://www.youtube.com/channel/',
    'https://www.youtube.com/@',
    'https://www.youtube.com/@han%20dle',
    'https://www.youtube.com/c/',
    'https://www.youtube.com/@handle/unknown-tab',
    'https://www.youtube.com/@handle/videos/extra',
    `https://example.com/watch?v=${VIDEO_ID}`,
    `https://youtube.com.example.com/watch?v=${VIDEO_ID}`,
    `https://youtube.com@example.com/watch?v=${VIDEO_ID}`,
    `https://www.youtube.com:8443/watch?v=${VIDEO_ID}`,
    `ftp://www.youtube.com/watch?v=${VIDEO_ID}`,
    'not a url',
  ])('leaves %s as an external link', (url) => {
    expect(parseYoutubeLink(url)).toBeNull()
  })
})
