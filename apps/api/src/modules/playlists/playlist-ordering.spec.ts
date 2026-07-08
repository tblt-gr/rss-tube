import { describe, expect, it } from 'vitest'
import {
  buildPlaylistItemOrderBy,
  comparePlaylistNames,
} from '@modules/playlists/playlist-ordering'

describe('comparePlaylistNames', () => {
  it('orders names alphabetically', () => {
    expect(comparePlaylistNames('alpha', 'beta')).toBe(-1)
    expect(comparePlaylistNames('beta', 'alpha')).toBe(1)
  })

  it('returns 0 for equal names', () => {
    expect(comparePlaylistNames('same', 'same')).toBe(0)
  })

  it('is case-insensitive', () => {
    expect(comparePlaylistNames('Zebra', 'apple')).toBe(1)
    expect(comparePlaylistNames('apple', 'Zebra')).toBe(-1)
  })

  it('ignores accents when comparing', () => {
    expect(comparePlaylistNames('éclair', 'eclair')).toBe(0)
    expect(comparePlaylistNames('crème', 'creme')).toBe(0)
  })

  it('sorts an accented name in its expected alphabetical position', () => {
    const names = ['Zoé', 'Été', 'ami']
    const sorted = [...names].sort(comparePlaylistNames)
    expect(sorted).toEqual(['ami', 'Été', 'Zoé'])
  })
})

describe('buildPlaylistItemOrderBy', () => {
  it('maps dateAddedNewest to addedAt desc', () => {
    expect(buildPlaylistItemOrderBy('dateAddedNewest')).toEqual({ addedAt: 'desc' })
  })

  it('maps dateAddedOldest to addedAt asc', () => {
    expect(buildPlaylistItemOrderBy('dateAddedOldest')).toEqual({ addedAt: 'asc' })
  })

  it('maps publishedNewest to video publishedAt desc', () => {
    expect(buildPlaylistItemOrderBy('publishedNewest')).toEqual({
      video: { publishedAt: 'desc' },
    })
  })

  it('maps publishedOldest to video publishedAt asc', () => {
    expect(buildPlaylistItemOrderBy('publishedOldest')).toEqual({
      video: { publishedAt: 'asc' },
    })
  })

  it('maps mostPopular to video viewCount desc with nulls last', () => {
    expect(buildPlaylistItemOrderBy('mostPopular')).toEqual({
      video: { viewCount: { sort: 'desc', nulls: 'last' } },
    })
  })

  it('maps position to position desc', () => {
    expect(buildPlaylistItemOrderBy('position')).toEqual({ position: 'desc' })
  })

  it('falls back to position desc when sort is undefined', () => {
    expect(buildPlaylistItemOrderBy(undefined)).toEqual({ position: 'desc' })
  })
})
