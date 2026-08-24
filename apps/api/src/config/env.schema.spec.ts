import { describe, expect, it } from 'vitest'
import { validateEnv } from './env.schema.js'

const BASE = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
}

const WITH_AUTH = {
  ...BASE,
  AUTH_ENABLED: 'true',
  JWT_SECRET: 'a'.repeat(32),
  TOTP_ENCRYPTION_KEY: 'b'.repeat(32),
}

describe('validateEnv', () => {
  it('refuses to start with AUTH_ENABLED=false in production without opt-in', () => {
    expect(() => validateEnv({ ...BASE, NODE_ENV: 'production', AUTH_ENABLED: 'false' })).toThrow(
      /Refusing to start: AUTH_ENABLED=false in production/,
    )
  })

  it('allows AUTH_ENABLED=false in production with the explicit opt-in', () => {
    const env = validateEnv({
      ...BASE,
      NODE_ENV: 'production',
      AUTH_ENABLED: 'false',
      ALLOW_INSECURE_NO_AUTH: 'true',
    })

    expect(env.AUTH_ENABLED).toBe(false)
    expect(env.ALLOW_INSECURE_NO_AUTH).toBe(true)
  })

  it('allows AUTH_ENABLED=false in development without opt-in', () => {
    const env = validateEnv({
      ...BASE,
      NODE_ENV: 'development',
      AUTH_ENABLED: 'false',
    })

    expect(env.AUTH_ENABLED).toBe(false)
    expect(env.ALLOW_INSECURE_NO_AUTH).toBe(false)
  })

  it('allows AUTH_ENABLED=true in production', () => {
    const env = validateEnv({ ...WITH_AUTH, NODE_ENV: 'production', LOG_LEVEL: 'error' })

    expect(env.AUTH_ENABLED).toBe(true)
    expect(env.LOG_LEVEL).toBe('error')
  })

  it('rejects an invalid log level', () => {
    expect(() => validateEnv({ ...WITH_AUTH, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/)
  })

  it('still requires JWT_SECRET and TOTP_ENCRYPTION_KEY when AUTH_ENABLED=true', () => {
    expect(() => validateEnv({ ...BASE, AUTH_ENABLED: 'true' })).toThrow(
      /JWT_SECRET must be at least 32 characters/,
    )
  })
})
