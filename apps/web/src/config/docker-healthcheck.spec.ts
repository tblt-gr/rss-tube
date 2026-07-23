import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const compose = readFileSync(resolve(__dirname, '../../../../docker-compose.yml'), 'utf8')
const nginxConfig = readFileSync(resolve(__dirname, '../../nginx.conf'), 'utf8')

const webService = compose.split(/^  web:$/m)[1]?.split(/^(?:  \w|\S)/m)[0] ?? ''
const healthcheck = webService.split(/^    healthcheck:$/m)[1]?.split(/^    \w/m)[0] ?? ''
const probe = healthcheck.match(/^\s+test: (.+)$/m)?.[1] ?? ''

describe('web container healthcheck', () => {
  it('declares a healthcheck probing the nginx root', () => {
    expect(healthcheck).not.toBe('')
    expect(probe).toContain('wget')
    expect(probe).toContain('--spider')
    expect(probe).toContain('http://127.0.0.1:8080/')
  })

  it('probes the address family nginx listens on', () => {
    expect(nginxConfig).toMatch(/^\s*listen 8080;$/m)
    expect(probe).not.toContain('localhost')
  })

  it('gives nginx a start period before failures are counted', () => {
    expect(healthcheck).toMatch(/^\s+interval: 10s$/m)
    expect(healthcheck).toMatch(/^\s+timeout: 5s$/m)
    expect(healthcheck).toMatch(/^\s+retries: 5$/m)
    expect(healthcheck).toMatch(/^\s+start_period: 10s$/m)
  })
})
