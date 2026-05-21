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

  it('extracts a YouTube id from legacy YouTube thumbnail host variants', () => {
    expect(
      extractYoutubeIdFromThumbnailUrl('https://i1.ytimg.com/vi/legacy11111/hqdefault.jpg'),
    ).toBe('legacy11111')
    expect(
      extractYoutubeIdFromThumbnailUrl('https://img.youtube.com/vi/legacy22222/mqdefault.jpg'),
    ).toBe('legacy22222')
    expect(
      extractYoutubeIdFromThumbnailUrl('https://i.ytimg.com/vi_webp/legacy33333/mqdefault.webp'),
    ).toBe('legacy33333')
  })

  it('returns null for non-standard thumbnail URLs', () => {
    expect(extractYoutubeIdFromThumbnailUrl('https://example.com/thumb.jpg')).toBeNull()
  })
})
