import { describe, expect, it } from 'vitest'
import { formatTimecode, formatWatchTime } from '@/lib/format-duration'

describe('formatTimecode', () => {
  it('formats zero seconds', () => {
    expect(formatTimecode(0)).toBe('0:00')
  })

  it('formats seconds only', () => {
    expect(formatTimecode(59)).toBe('0:59')
  })

  it('formats minutes and seconds', () => {
    expect(formatTimecode(90)).toBe('1:30')
  })

  it('pads seconds below 10', () => {
    expect(formatTimecode(65)).toBe('1:05')
  })

  it('formats exactly one hour', () => {
    expect(formatTimecode(3600)).toBe('1:00:00')
  })

  it('formats hours minutes seconds', () => {
    expect(formatTimecode(3661)).toBe('1:01:01')
  })

  it('pads minutes below 10 when hours present', () => {
    expect(formatTimecode(3605)).toBe('1:00:05')
  })
})

describe('formatWatchTime', () => {
  it('formats seconds below one minute', () => {
    expect(formatWatchTime(45)).toBe('45s')
  })

  it('formats exactly one minute', () => {
    expect(formatWatchTime(60)).toBe('1m')
  })

  it('formats minutes only', () => {
    expect(formatWatchTime(3599)).toBe('59m')
  })

  it('formats exactly one hour', () => {
    expect(formatWatchTime(3600)).toBe('1h 0m')
  })

  it('formats hours and minutes', () => {
    expect(formatWatchTime(5400)).toBe('1h 30m')
  })
})
