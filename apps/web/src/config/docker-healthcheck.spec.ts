import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const compose = readFileSync(resolve(__dirname, '../../../../docker-compose.yml'), 'utf8')

const webService = compose.split(/^  web:$/m)[1]?.split(/^  \w/m)[0] ?? ''

describe('web container healthcheck', () => {
  it('declares a healthcheck probing the nginx root', () => {
    expect(webService).toContain('healthcheck:')

    const test = webService.match(/^\s+test: (\[.+\])$/m)?.[1] ?? ''

    expect(test).toContain("'CMD'")
    expect(test).toContain("'wget'")
    expect(test).toContain("'--spider'")
    expect(test).toContain("'http://localhost:80/'")
  })

  it('gives nginx a start period before failures are counted', () => {
    expect(webService).toMatch(/^\s+start_period: \d+s$/m)
    expect(webService).toMatch(/^\s+retries: \d+$/m)
  })
})
