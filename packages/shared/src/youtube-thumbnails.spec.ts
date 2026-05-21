import { describe, expect, it } from 'vitest'
import { buildYoutubeThumbnailUrl, extractYoutubeIdFromThumbnailUrl } from './youtube-thumbnails.js'

describe('youtube thumbnails', () => {
  it('builds the standard mqdefault thumbnail URL', () => {
    expect(buildYoutubeThumbnailUrl('abc12345678')).toBe(
      'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
    )
  })

  it('extracts a YouTube id from a standard thumbnail URL', () => {
    expect(
      extractYoutubeIdFromThumbnailUrl('https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg'),
    ).toBe('abc12345678')
  })

  it('returns null for non-standard thumbnail URLs', () => {
    expect(extractYoutubeIdFromThumbnailUrl('https://example.com/thumb.jpg')).toBeNull()
  })
})
