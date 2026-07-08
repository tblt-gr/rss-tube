import { describe, expect, it } from 'vitest'
import { extractPlaylistVideoId } from '@modules/playlists/playlist-url'

describe('extractPlaylistVideoId', () => {
  it('extracts the id from a watch URL', () => {
    expect(extractPlaylistVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    )
  })

  it('extracts the id from an embed URL', () => {
    expect(extractPlaylistVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts the id from a shorts URL', () => {
    expect(extractPlaylistVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts the id from a youtu.be short link', () => {
    expect(extractPlaylistVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('ignores extra query params after the id', () => {
    expect(extractPlaylistVideoId('https://youtu.be/dQw4w9WgXcQ?t=42')).toBe('dQw4w9WgXcQ')
  })

  it('accepts a raw 11-character id', () => {
    expect(extractPlaylistVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('trims surrounding whitespace', () => {
    expect(extractPlaylistVideoId('  dQw4w9WgXcQ  ')).toBe('dQw4w9WgXcQ')
  })

  it('returns null for a raw id of the wrong length', () => {
    expect(extractPlaylistVideoId('short')).toBeNull()
    expect(extractPlaylistVideoId('dQw4w9WgXcQextra')).toBeNull()
  })

  it('returns null for an unrelated URL', () => {
    expect(extractPlaylistVideoId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
  })

  it('returns null for empty input', () => {
    expect(extractPlaylistVideoId('')).toBeNull()
  })
})
