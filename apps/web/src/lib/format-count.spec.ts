import { describe, expect, it } from 'vitest'
import { formatCount } from '@/lib/format-count'

const NARROW_NO_BREAK_SPACE = '\u202f'

describe('formatCount', () => {
  it('should group thousands with a narrow no-break space in French', () => {
    expect(formatCount(1128, 'fr')).toBe(`1${NARROW_NO_BREAK_SPACE}128`)
  })

  it('should group thousands with a comma in English', () => {
    expect(formatCount(1128, 'en')).toBe('1,128')
  })

  it('should leave counts below one thousand ungrouped', () => {
    expect(formatCount(0, 'fr')).toBe('0')
    expect(formatCount(999, 'en')).toBe('999')
  })
})
