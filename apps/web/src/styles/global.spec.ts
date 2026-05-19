import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('global layout styles', () => {
  it('reserves vertical scrollbar space to keep video grids stable while content loads', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/global.css'), 'utf8')

    expect(css).toMatch(/scrollbar-gutter:\s*stable/)
  })
})
