import { describe, expect, it } from 'vitest'
import {
  TEXT_CONTRAST,
  adjustLightness,
  contrastRatio,
  isHexColor,
  minContrast,
  normalizeHex,
  parseHexInput,
  readableOn,
} from '@/lib/color-contrast'

describe('contrastRatio', () => {
  it('returns 21 for black on white, whatever the order', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrastRatio('#ffffff', '#000')).toBeCloseTo(21)
  })

  it('returns 1 for identical colours', () => {
    expect(contrastRatio('#ff8a4c', '#ff8a4c')).toBe(1)
  })

  it('matches the WCAG reference value for a mid grey on white', () => {
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
  })
})

describe('isHexColor and normalizeHex', () => {
  it('accepts three and six digit hex colours only', () => {
    expect(isHexColor('#abc')).toBe(true)
    expect(isHexColor(' #A1B2C3 ')).toBe(true)
    expect(isHexColor('rgba(0, 0, 0, 0.1)')).toBe(false)
    expect(isHexColor('')).toBe(false)
  })

  it('expands and lowercases', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
  })
})

describe('adjustLightness', () => {
  const darkSurfaces = ['#131211', '#2d2a27']

  it('keeps a colour that already passes', () => {
    expect(adjustLightness('#ff8a4c', darkSurfaces, TEXT_CONTRAST, 'lighten')).toBe('#ff8a4c')
  })

  it('lightens a dark colour until it passes on every surface', () => {
    const adjusted = adjustLightness('#1a237e', darkSurfaces, TEXT_CONTRAST, 'lighten')
    expect(adjusted).not.toBe('#1a237e')
    expect(minContrast(adjusted, darkSurfaces)).toBeGreaterThanOrEqual(TEXT_CONTRAST)
  })

  it('darkens a light colour until it passes', () => {
    const adjusted = adjustLightness('#ffeb3b', ['#ffffff'], TEXT_CONTRAST, 'darken')
    expect(minContrast(adjusted, ['#ffffff'])).toBeGreaterThanOrEqual(TEXT_CONTRAST)
  })
})

describe('readableOn', () => {
  it('picks white on dark fills and black on light fills', () => {
    expect(readableOn('#1a237e')).toBe('#ffffff')
    expect(readableOn('#ffeb3b')).toBe('#000000')
  })
})

describe('parseHexInput', () => {
  it('accepts six hex digits, with or without the hash, in any case', () => {
    expect(parseHexInput('#1A237E')).toBe('#1a237e')
    expect(parseHexInput(' 00897b ')).toBe('#00897b')
  })

  it.each(['#abc', '#1a237', '#1a237e0', 'red', ''])('rejects %j', (value) => {
    expect(parseHexInput(value)).toBeNull()
  })
})
