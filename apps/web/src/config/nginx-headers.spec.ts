import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const headersConfig = readFileSync(resolve(__dirname, '../../security-headers.conf'), 'utf8')
const hideHeadersConfig = readFileSync(resolve(__dirname, '../../proxy-hide-headers.conf'), 'utf8')
const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')
const dockerfile = readFileSync(resolve(__dirname, '../../Dockerfile'), 'utf8')
const csp = headersConfig.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? ''

const locationBlocks = nginxConfig.split(/^\s*location\s/m).slice(1)

const nginxSetHeaders = [...headersConfig.matchAll(/^add_header ([\w-]+)/gm)].map(
  (match) => match[1],
)

describe('nginx security headers', () => {
  it('allows the YouTube iframe API script and embed used by the player', () => {
    expect(csp).toContain("script-src 'self' https://www.youtube.com")
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(csp).toContain('frame-src https://www.youtube.com')
  })

  it('allows YouTube thumbnail image hosts used by video and playlist thumbnails', () => {
    expect(csp).toContain('img-src')
    expect(csp).toContain('https://*.ytimg.com')
    expect(csp).toContain('https://img.youtube.com')
  })

  it('isolates the browsing context with cross-origin policies', () => {
    expect(headersConfig).toContain('add_header Cross-Origin-Opener-Policy "same-origin" always;')
    expect(headersConfig).toContain('add_header Cross-Origin-Resource-Policy "same-origin" always;')
  })

  it('does not enable COEP, which would break the YouTube iframe embed', () => {
    expect(headersConfig).not.toContain('Cross-Origin-Embedder-Policy')
    expect(nginxConfig).not.toContain('add_header Cross-Origin-Embedder-Policy')
  })

  it('nginx.conf includes the security headers file', () => {
    expect(nginxConfig).toContain('include /etc/nginx/conf.d/security-headers.conf')
  })

  it('blocks the API documentation path and all of its sub-routes', () => {
    expect(nginxConfig).toMatch(/location = \/api\/docs\s*{\s*return 404;/)
    expect(nginxConfig).toMatch(/location \^~ \/api\/docs\/\s*{\s*return 404;/)
  })

  it('re-includes the security headers in every location declaring its own add_header', () => {
    const blocks = locationBlocks.filter((block) => block.includes('add_header'))

    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      expect(block).toContain('include /etc/nginx/conf.d/security-headers.conf')
    }
  })

  it('hides the upstream copy of every header nginx sets itself', () => {
    const blocks = locationBlocks.filter((block) => block.includes('proxy_pass'))

    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      expect(block).toContain('include /etc/nginx/conf.d/proxy-hide-headers.conf')
    }

    expect(nginxSetHeaders.length).toBeGreaterThan(0)
    for (const header of nginxSetHeaders) {
      expect(hideHeadersConfig).toContain(`proxy_hide_header ${header};`)
    }
  })

  it('hides the HSTS header helmet sets, which belongs to the TLS-terminating proxy', () => {
    expect(hideHeadersConfig).toContain('proxy_hide_header Strict-Transport-Security;')
    expect(headersConfig).not.toContain('Strict-Transport-Security')
  })

  it('copies every included conf file into the image', () => {
    const included = new Set(
      [...nginxConfig.matchAll(/include \/etc\/nginx\/conf\.d\/([\w.-]+);/g)].map(
        (match) => match[1],
      ),
    )

    expect(included.size).toBeGreaterThan(0)
    for (const file of included) {
      const name = file.replace(/\./g, '\\.')
      expect(dockerfile).toMatch(
        new RegExp(`^COPY .*apps/web/${name} /etc/nginx/conf\\.d/${name}$`, 'm'),
      )
    }
  })
})
