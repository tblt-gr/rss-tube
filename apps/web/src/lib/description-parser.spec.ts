import { describe, expect, it } from 'vitest'
import { parseTokens, extractChapters } from '@/lib/description-parser'
import { formatTimecode } from '@/lib/format-duration'

describe('formatTimecode', () => {
  it('formats 0 seconds', () => {
    expect(formatTimecode(0)).toBe('0:00')
  })

  it('formats 90 seconds', () => {
    expect(formatTimecode(90)).toBe('1:30')
  })

  it('formats 3661 seconds', () => {
    expect(formatTimecode(3661)).toBe('1:01:01')
  })

  it('formats 59 seconds', () => {
    expect(formatTimecode(59)).toBe('0:59')
  })

  it('formats 3600 seconds (1 hour)', () => {
    expect(formatTimecode(3600)).toBe('1:00:00')
  })
})

describe('parseTokens', () => {
  it('returns empty array for empty string', () => {
    expect(parseTokens('')).toEqual([])
  })

  it('returns a single text token for plain text', () => {
    const tokens = parseTokens('Hello world')
    expect(tokens).toEqual([{ type: 'text', content: 'Hello world' }])
  })

  it('detects URL token', () => {
    const tokens = parseTokens('Check https://example.com here')
    expect(tokens).toEqual([
      { type: 'text', content: 'Check ' },
      { type: 'url', content: 'https://example.com', href: 'https://example.com' },
      { type: 'text', content: ' here' },
    ])
  })

  it('strips trailing punctuation from URLs', () => {
    const dot = parseTokens('See https://example.com.')
    expect(dot.find((t) => t.type === 'url')?.href).toBe('https://example.com')

    const paren = parseTokens('(see https://example.com)')
    expect(paren.find((t) => t.type === 'url')?.href).toBe('https://example.com')

    const comma = parseTokens('https://example.com/path?q=1,')
    expect(comma.find((t) => t.type === 'url')?.href).toBe('https://example.com/path?q=1')
  })

  it('classifies a YouTube video link and keeps the original URL', () => {
    const url = 'https://youtu.be/s3RdriI6sa0?t=1m30s&si=abc'
    const tokens = parseTokens(`Watch ${url}.`)
    expect(tokens[1]).toEqual({
      type: 'url',
      content: url,
      href: url,
      youtube: { kind: 'video', youtubeId: 's3RdriI6sa0', startSeconds: 90 },
    })
  })

  it('classifies a YouTube channel link after stripping trailing punctuation', () => {
    const [, token] = parseTokens('(https://www.youtube.com/@MatthieuLouvet)')
    expect(token.youtube).toEqual({
      kind: 'channelUrl',
      url: 'https://www.youtube.com/@MatthieuLouvet',
    })
  })

  it('leaves other URLs and hashtags unclassified', () => {
    const tokens = parseTokens(
      'https://example.com https://www.youtube.com/playlist?list=PL1 #music 1:30',
    )
    expect(tokens.filter((token) => 'youtube' in token)).toEqual([])
  })

  it('detects hashtag token', () => {
    const tokens = parseTokens('Tags: #music #rock')
    expect(tokens).toEqual([
      { type: 'text', content: 'Tags: ' },
      { type: 'hashtag', content: '#music', href: 'https://www.youtube.com/hashtag/music' },
      { type: 'text', content: ' ' },
      { type: 'hashtag', content: '#rock', href: 'https://www.youtube.com/hashtag/rock' },
    ])
  })

  it('detects MM:SS timecode token', () => {
    const tokens = parseTokens('Jump to 1:30')
    expect(tokens).toEqual([
      { type: 'text', content: 'Jump to ' },
      { type: 'timecode', content: '1:30', seconds: 90 },
    ])
  })

  it('detects H:MM:SS timecode token', () => {
    const tokens = parseTokens('See 1:01:01 for details')
    expect(tokens).toEqual([
      { type: 'text', content: 'See ' },
      { type: 'timecode', content: '1:01:01', seconds: 3661 },
      { type: 'text', content: ' for details' },
    ])
  })

  it('handles multiple tokens mixed together', () => {
    const tokens = parseTokens('Visit https://example.com or use #tag at 2:30')
    expect(tokens.length).toBeGreaterThan(0)
    const types = tokens.map((t) => t.type)
    expect(types).toContain('url')
    expect(types).toContain('hashtag')
    expect(types).toContain('timecode')
  })

  it('does not emit empty text tokens', () => {
    const tokens = parseTokens('#music')
    const emptyTexts = tokens.filter((t) => t.type === 'text' && t.content === '')
    expect(emptyTexts).toHaveLength(0)
  })
})

describe('extractChapters', () => {
  it('returns empty array when no chapters', () => {
    expect(extractChapters('No timestamps here')).toEqual([])
  })

  it('extracts MM:SS chapters', () => {
    const text = '0:00 Intro\n1:30 Main part\n3:45 Outro'
    const chapters = extractChapters(text)
    expect(chapters).toEqual([
      { seconds: 0, label: 'Intro' },
      { seconds: 90, label: 'Main part' },
      { seconds: 225, label: 'Outro' },
    ])
  })

  it('extracts H:MM:SS chapters', () => {
    const text = '0:00:00 Start\n1:01:01 Middle\n2:00:00 End'
    const chapters = extractChapters(text)
    expect(chapters).toEqual([
      { seconds: 0, label: 'Start' },
      { seconds: 3661, label: 'Middle' },
      { seconds: 7200, label: 'End' },
    ])
  })

  it('handles mixed MM:SS and H:MM:SS', () => {
    const text = '0:00 Intro\n1:00:00 Hour mark'
    const chapters = extractChapters(text)
    expect(chapters).toEqual([
      { seconds: 0, label: 'Intro' },
      { seconds: 3600, label: 'Hour mark' },
    ])
  })
})
