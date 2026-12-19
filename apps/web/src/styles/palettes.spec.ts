import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_PALETTES, type ThemePalette } from '@shared/schemas/settings.schema'
import { LOGO_GLYPH_COLOR } from '@/lib/accent-color'
import { NON_TEXT_CONTRAST, TEXT_CONTRAST, contrastRatio } from '@/lib/color-contrast'

const variables = readFileSync(resolve(__dirname, 'variables.css'), 'utf8')

const MODES = ['dark', 'light'] as const
const SURFACES = ['--bg-primary', '--bg-secondary', '--bg-tertiary', '--bg-elevated']
const FOREGROUNDS = ['--text-primary', '--text-secondary', '--accent', '--danger']
const COLOUR_TOKENS = [
  ...SURFACES,
  '--bg-surface',
  '--border-color',
  '--border-light',
  ...FOREGROUNDS,
  '--on-accent',
  '--on-danger',
  '--hover-color',
  '--hover-strong-color',
  '--scrollbar-color',
  '--logo-tile',
]

function selectorFor(palette: ThemePalette, mode: (typeof MODES)[number]): string {
  if (palette === 'ember')
    return mode === 'dark' ? "[data-palette='ember']" : "[data-theme='light']"
  return mode === 'dark'
    ? `[data-palette='${palette}']`
    : `[data-palette='${palette}'][data-theme='light']`
}

function readBlock(selector: string): Record<string, string> {
  const blocks = [...variables.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  const block = blocks.find(([, selectors]) =>
    selectors.split(',').some((candidate) => candidate.trim() === selector),
  )
  if (!block) throw new Error(`No block for ${selector}`)
  return Object.fromEntries(
    [...block[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, token, value]) => [
      token,
      value.trim(),
    ]),
  )
}

const CONTRAST_EXCEPTIONS: Record<string, number> = {
  'classic:dark:--accent': NON_TEXT_CONTRAST,
}

function requiredContrast(palette: ThemePalette, mode: string, token: string): number {
  return CONTRAST_EXCEPTIONS[`${palette}:${mode}:${token}`] ?? TEXT_CONTRAST
}

const themes = THEME_PALETTES.flatMap((palette) =>
  MODES.map((mode) => ({ palette, mode, tokens: readBlock(selectorFor(palette, mode)) })),
)

describe.each(themes)('$palette palette, $mode mode', ({ palette, mode, tokens }) => {
  it('defines every colour token', () => {
    expect(Object.keys(tokens)).toEqual(expect.arrayContaining(COLOUR_TOKENS))
  })

  it.each(FOREGROUNDS)('%s reaches its contrast target on every surface', (foreground) => {
    for (const surface of SURFACES) {
      expect(contrastRatio(tokens[foreground], tokens[surface])).toBeGreaterThanOrEqual(
        requiredContrast(palette, mode, foreground),
      )
    }
  })

  it('reaches AA for text drawn on the accent and danger fills', () => {
    expect(contrastRatio(tokens['--on-accent'], tokens['--accent'])).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    )
    expect(contrastRatio(tokens['--on-danger'], tokens['--danger'])).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    )
  })

  it('keeps the logo glyph legible on its tile', () => {
    expect(contrastRatio(LOGO_GLYPH_COLOR, tokens['--logo-tile'])).toBeGreaterThanOrEqual(
      NON_TEXT_CONTRAST,
    )
  })
})

describe('Ember', () => {
  it('stays the palette applied when no palette is selected', () => {
    expect(variables).toMatch(/:root,\s*\[data-palette='ember'\]\s*\{/)
  })
})

describe('contrast exceptions', () => {
  it('only lists tokens that really fall short of AA', () => {
    for (const key of Object.keys(CONTRAST_EXCEPTIONS)) {
      const [palette, mode, token] = key.split(':')
      const tokens = readBlock(selectorFor(palette as ThemePalette, mode as (typeof MODES)[number]))
      const lowest = Math.min(
        ...SURFACES.map((surface) => contrastRatio(tokens[token], tokens[surface])),
      )
      expect(lowest).toBeLessThan(TEXT_CONTRAST)
    }
  })
})
