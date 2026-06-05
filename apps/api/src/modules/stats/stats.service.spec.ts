import { describe, it, expect, beforeEach } from 'vitest'
import { StatsService } from './stats.service.js'

const mockPrisma = { $queryRaw: async () => [] }

describe('StatsService.getPeriodCutoff', () => {
  let service: StatsService

  beforeEach(() => {
    service = new StatsService(mockPrisma as never)
  })

  it('returns cutoff ~7 days ago for "7d"', () => {
    const before = Date.now()
    const { cutoff, periodStart } = service.getPeriodCutoff('7d')
    const after = Date.now()
    expect(cutoff).not.toBeNull()
    const expected = 7 * 24 * 3600_000
    expect(before - cutoff!.getTime()).toBeGreaterThanOrEqual(expected - 1000)
    expect(after - cutoff!.getTime()).toBeLessThanOrEqual(expected + 1000)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns cutoff ~30 days ago for "30d"', () => {
    const before = Date.now()
    const { cutoff, periodStart } = service.getPeriodCutoff('30d')
    const after = Date.now()
    expect(cutoff).not.toBeNull()
    const expected = 30 * 24 * 3600_000
    expect(before - cutoff!.getTime()).toBeGreaterThanOrEqual(expected - 1000)
    expect(after - cutoff!.getTime()).toBeLessThanOrEqual(expected + 1000)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns Jan 1 of current year for "year"', () => {
    const { cutoff, periodStart } = service.getPeriodCutoff('year')
    expect(cutoff).not.toBeNull()
    const jan1 = new Date(new Date().getFullYear(), 0, 1)
    expect(cutoff!.getFullYear()).toBe(jan1.getFullYear())
    expect(cutoff!.getMonth()).toBe(0)
    expect(cutoff!.getDate()).toBe(1)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns null for "all"', () => {
    const { cutoff, periodStart } = service.getPeriodCutoff('all')
    expect(cutoff).toBeNull()
    expect(periodStart).toBeNull()
  })
})
