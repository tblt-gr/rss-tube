import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('nginx content security policy', () => {
  it('allows the YouTube iframe API script used by the player', () => {
    const headersConfig = readFileSync(resolve(__dirname, '../../security-headers.conf'), 'utf8')
    const csp = headersConfig.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? ''

    expect(csp).toContain("script-src 'self' https://www.youtube.com")
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'")
  })

  it('allows YouTube thumbnail image hosts used by video and playlist thumbnails', () => {
    const headersConfig = readFileSync(resolve(__dirname, '../../security-headers.conf'), 'utf8')
    const csp = headersConfig.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? ''

    expect(csp).toContain('img-src')
    expect(csp).toContain('https://*.ytimg.com')
    expect(csp).toContain('https://img.youtube.com')
  })

  it('nginx.conf includes the security headers file', () => {
    const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')
    expect(nginxConfig).toContain('include /etc/nginx/conf.d/security-headers.conf')
  })
})
