import { describe, it, expect } from 'vitest'
import { applyChannelFilters, applyGlobalFilters } from '@modules/feed/filter-entries'

const makeEntry = (title: string, description?: string) => ({ title, description })

describe('applyChannelFilters', () => {
  it('returns all entries when no filters', () => {
    const entries = [makeEntry('Video 1'), makeEntry('Video 2')]
    expect(applyChannelFilters(entries, [])).toEqual(entries)
  })

  describe('BLACKLIST', () => {
    it('excludes entry when expression matches title', () => {
      const entries = [makeEntry('Short video'), makeEntry('Long video')]
      const filters = [{ field: 'TITLE' as const, mode: 'BLACKLIST' as const, expressions: ['short'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('Long video')])
    })

    it('excludes entry when expression matches description', () => {
      const entries = [
        makeEntry('Video 1', 'sponsored content here'),
        makeEntry('Video 2', 'no ads'),
      ]
      const filters = [{ field: 'DESCRIPTION' as const, mode: 'BLACKLIST' as const, expressions: ['sponsored'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('Video 2', 'no ads')])
    })

    it('keeps entry when no expression matches', () => {
      const entries = [makeEntry('Clean video')]
      const filters = [{ field: 'TITLE' as const, mode: 'BLACKLIST' as const, expressions: ['spam', 'ad'] }]
      expect(applyChannelFilters(entries, filters)).toEqual(entries)
    })

    it('excludes entry when at least one expression matches (OR logic)', () => {
      const entries = [makeEntry('Sponsored ad'), makeEntry('Clean video')]
      const filters = [{ field: 'TITLE' as const, mode: 'BLACKLIST' as const, expressions: ['sponsored', 'ad'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('Clean video')])
    })
  })

  describe('WHITELIST', () => {
    it('keeps entry when expression matches title', () => {
      const entries = [makeEntry('Tutorial video'), makeEntry('Vlog')]
      const filters = [{ field: 'TITLE' as const, mode: 'WHITELIST' as const, expressions: ['tutorial'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('Tutorial video')])
    })

    it('excludes entry when no expression matches', () => {
      const entries = [makeEntry('Random video'), makeEntry('Another video')]
      const filters = [{ field: 'TITLE' as const, mode: 'WHITELIST' as const, expressions: ['tutorial'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([])
    })

    it('keeps entry when at least one expression matches (OR logic)', () => {
      const entries = [makeEntry('Tutorial video'), makeEntry('Guide to cooking'), makeEntry('Vlog')]
      const filters = [{ field: 'TITLE' as const, mode: 'WHITELIST' as const, expressions: ['tutorial', 'guide'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([
        makeEntry('Tutorial video'),
        makeEntry('Guide to cooking'),
      ])
    })
  })

  describe('case-insensitivity', () => {
    it('matches case-insensitively for blacklist', () => {
      const entries = [makeEntry('SPAM video'), makeEntry('good video')]
      const filters = [{ field: 'TITLE' as const, mode: 'BLACKLIST' as const, expressions: ['spam'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('good video')])
    })

    it('matches case-insensitively for whitelist', () => {
      const entries = [makeEntry('TUTORIAL video'), makeEntry('vlog')]
      const filters = [{ field: 'TITLE' as const, mode: 'WHITELIST' as const, expressions: ['Tutorial'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('TUTORIAL video')])
    })
  })

  describe('multiple filters', () => {
    it('applies all filters (AND logic between filters)', () => {
      const entries = [
        makeEntry('Tutorial video', 'sponsored'),
        makeEntry('Tutorial video', 'no ads'),
        makeEntry('Vlog', 'no ads'),
      ]
      const filters = [
        { field: 'TITLE' as const, mode: 'WHITELIST' as const, expressions: ['tutorial'] },
        { field: 'DESCRIPTION' as const, mode: 'BLACKLIST' as const, expressions: ['sponsored'] },
      ]
      expect(applyChannelFilters(entries, filters)).toEqual([makeEntry('Tutorial video', 'no ads')])
    })
  })

  describe('null/undefined description', () => {
    it('treats null description as empty string', () => {
      const entries = [{ title: 'Video', description: null }]
      const filters = [{ field: 'DESCRIPTION' as const, mode: 'WHITELIST' as const, expressions: ['word'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([])
    })

    it('treats undefined description as empty string', () => {
      const entries = [makeEntry('Video')]
      const filters = [{ field: 'DESCRIPTION' as const, mode: 'WHITELIST' as const, expressions: ['word'] }]
      expect(applyChannelFilters(entries, filters)).toEqual([])
    })
  })
})

describe('applyGlobalFilters', () => {
  it('returns all entries unchanged when no filters and hideNoDescription is false', () => {
    const entries = [makeEntry('Video 1', 'desc'), makeEntry('Video 2')]
    expect(applyGlobalFilters(entries, [], false)).toEqual(entries)
  })

  it('excludes entry when title filter matches', () => {
    const entries = [makeEntry('Sponsored video'), makeEntry('Good video')]
    const filters = [{ field: 'TITLE' as const, expressions: ['sponsored'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual([makeEntry('Good video')])
  })

  it('excludes entry when description filter matches', () => {
    const entries = [
      makeEntry('Video 1', 'ad content here'),
      makeEntry('Video 2', 'no ads'),
    ]
    const filters = [{ field: 'DESCRIPTION' as const, expressions: ['ad content'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual([makeEntry('Video 2', 'no ads')])
  })

  it('keeps entry when no expression matches', () => {
    const entries = [makeEntry('Clean video', 'normal description')]
    const filters = [{ field: 'TITLE' as const, expressions: ['spam'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual(entries)
  })

  it('matches case-insensitively', () => {
    const entries = [makeEntry('SPAM video'), makeEntry('clean video')]
    const filters = [{ field: 'TITLE' as const, expressions: ['spam'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual([makeEntry('clean video')])
  })

  it('hideNoDescription: true excludes entries with null description', () => {
    const entries = [{ title: 'Video', description: null }]
    expect(applyGlobalFilters(entries, [], true)).toEqual([])
  })

  it('hideNoDescription: true excludes entries with empty string description', () => {
    const entries = [makeEntry('Video', '')]
    expect(applyGlobalFilters(entries, [], true)).toEqual([])
  })

  it('hideNoDescription: false keeps entries with null description', () => {
    const entries = [{ title: 'Video', description: null }]
    expect(applyGlobalFilters(entries, [], false)).toEqual(entries)
  })

  it('does not exclude entry with null description when only title filter matches nothing', () => {
    const entries = [{ title: 'Good video', description: null }]
    const filters = [{ field: 'TITLE' as const, expressions: ['spam'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual(entries)
  })

  it('does not exclude entry with null description via description filter', () => {
    const entries = [{ title: 'Video', description: null }]
    const filters = [{ field: 'DESCRIPTION' as const, expressions: ['keyword'] }]
    expect(applyGlobalFilters(entries, filters, false)).toEqual(entries)
  })
})
