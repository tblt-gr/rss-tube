import { describe, expect, it } from 'vitest'
import { LOGO_GLYPH_COLOR, deriveCustomAccent } from '@/lib/accent-color'
import { NON_TEXT_CONTRAST, TEXT_CONTRAST, contrastRatio, minContrast } from '@/lib/color-contrast'

const surfaces = {
  dark: ['#131211', '#1d1b19', '#24211f', '#2d2a27'],
  light: ['#faf8f5', '#ffffff', '#f1eee9', '#e8e4de'],
}

const SAMPLE_COLOURS = [
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#808080',
  '#000000',
  '#ffffff',
  '#8e24aa',
  '#00897b',
]

describe('deriveCustomAccent', () => {
  it.each(SAMPLE_COLOURS)('makes %s reach AA in both modes', (colour) => {
    const derived = deriveCustomAccent(colour, surfaces)

    for (const mode of ['dark', 'light'] as const) {
      const { accent, onAccent } = derived[mode]
      expect(minContrast(accent, surfaces[mode])).toBeGreaterThanOrEqual(TEXT_CONTRAST)
      expect(contrastRatio(onAccent, accent)).toBeGreaterThanOrEqual(TEXT_CONTRAST)
    }
    expect(contrastRatio(LOGO_GLYPH_COLOR, derived.logoTile)).toBeGreaterThanOrEqual(
      NON_TEXT_CONTRAST,
    )
  })

  it('keeps the colour where it already passes and records the source', () => {
    const derived = deriveCustomAccent('#FF8A4C', surfaces)

    expect(derived.source).toBe('#ff8a4c')
    expect(derived.dark.accent).toBe('#ff8a4c')
    expect(derived.light.accent).not.toBe('#ff8a4c')
  })
})
