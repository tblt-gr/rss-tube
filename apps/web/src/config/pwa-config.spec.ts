import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('pwa service worker caching policy', () => {
  const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')

  it('serves the service worker with a no-cache policy so updates are picked up', () => {
    expect(nginxConfig).toMatch(/location = \/sw\.js \{[^}]*Cache-Control "no-cache"/s)
  })

  it('serves the registration script with a no-cache policy', () => {
    expect(nginxConfig).toMatch(/location = \/registerSW\.js \{[^}]*Cache-Control "no-cache"/s)
  })

  it('serves the web manifest with a no-cache policy', () => {
    expect(nginxConfig).toMatch(/location ~\* \\\.webmanifest\$ \{[^}]*Cache-Control "no-cache"/s)
  })
})

describe('pwa vite configuration', () => {
  const viteConfig = readFileSync(resolve(__dirname, '../../vite.config.ts'), 'utf8')

  it('registers the PWA plugin with auto-update', () => {
    expect(viteConfig).toContain('VitePWA(')
    expect(viteConfig).toContain("registerType: 'autoUpdate'")
  })

  it('declares the required installable icon sizes including a maskable variant', () => {
    expect(viteConfig).toContain("sizes: '192x192'")
    expect(viteConfig).toContain("sizes: '512x512'")
    expect(viteConfig).toContain("purpose: 'maskable'")
  })

  it('uses standalone display and a start url', () => {
    expect(viteConfig).toContain("display: 'standalone'")
    expect(viteConfig).toContain("start_url: '/'")
  })

  it('never serves api or socket traffic from the service worker', () => {
    expect(viteConfig).toContain('navigateFallbackDenylist')
    expect(viteConfig).toContain('/^\\/api/')
    expect(viteConfig).toContain('/^\\/socket\\.io/')
  })
})
