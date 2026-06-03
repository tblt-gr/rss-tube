import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('nginx content security policy', () => {
  it('allows the YouTube iframe API script used by the player', () => {
    const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')
    const csp = nginxConfig.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? ''

    expect(csp).toContain("script-src 'self' https://www.youtube.com")
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'")
  })
})
