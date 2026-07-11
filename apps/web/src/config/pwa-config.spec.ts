import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('pwa service worker caching policy', () => {
  const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')

  it('serves the service worker with a no-cache policy so updates are picked up', () => {
    expect(nginxConfig).toMatch(/location = \/sw\.js \{[^}]*Cache-Control "no-cache"/s)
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

  it('registers the service worker immediately so auto-update reloads the page', () => {
    const main = readFileSync(resolve(__dirname, '../main.tsx'), 'utf8')
    expect(main).toContain("import { registerSW } from 'virtual:pwa-register'")
    expect(main).toContain('registerSW({ immediate: true })')
  })
})
