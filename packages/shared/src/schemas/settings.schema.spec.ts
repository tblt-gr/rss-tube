import { describe, expect, it } from 'vitest'
import { THEME_PALETTES, UpdateSettingsSchema, isThemePalette } from './settings.schema'

describe('UpdateSettingsSchema', () => {
  it.each(THEME_PALETTES)('accepts the %s palette', (themePalette) => {
    expect(UpdateSettingsSchema.safeParse({ themePalette }).success).toBe(true)
  })

  it('rejects an unknown palette', () => {
    expect(UpdateSettingsSchema.safeParse({ themePalette: 'neon' }).success).toBe(false)
  })

  it('accepts a lowercase six-digit hex accent colour and null', () => {
    expect(UpdateSettingsSchema.safeParse({ accentColor: '#1a2b3c' }).success).toBe(true)
    expect(UpdateSettingsSchema.safeParse({ accentColor: null }).success).toBe(true)
  })

  it.each(['#ABCDEF', '#abc', 'red', 'rgb(0, 0, 0)', '#12345678'])(
    'rejects the accent colour %s',
    (accentColor) => {
      expect(UpdateSettingsSchema.safeParse({ accentColor }).success).toBe(false)
    },
  )
})

describe('isThemePalette', () => {
  it('recognises the predefined palettes only', () => {
    expect(isThemePalette('ink')).toBe(true)
    expect(isThemePalette('neon')).toBe(false)
    expect(isThemePalette(undefined)).toBe(false)
  })
})
