import { describe, expect, it } from 'vitest'
import * as OTPAuth from 'otpauth'
import { buildOtpauthUri, generateTotpSecret, verifyTotp } from '@modules/auth/totp'

function generateToken(secret: string): string {2
  return new OTPAuth.TOTP({
    issuer: 'rss-tube',
    label: 'rss-tube',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).generate()
}

describe('totp', () => {
  it('generates a base32 secret', () => {
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]+$/)
  })

  it('builds an otpauth URI embedding the secret and issuer', () => {
    const secret = generateTotpSecret()
    const uri = buildOtpauthUri('admin', secret)
    expect(uri).toContain('otpauth://totp/')
    expect(uri).toContain(`secret=${secret}`)
    expect(uri).toContain('issuer=rss-tube')
  })

  it('verifies a freshly generated token with delta 0', () => {
    const secret = generateTotpSecret()
    expect(verifyTotp(generateToken(secret), secret)).toBe(0)
  })

  it('returns null for a token generated from a different secret', () => {
    const secret = generateTotpSecret()
    const otherSecret = generateTotpSecret()
    expect(verifyTotp(generateToken(otherSecret), secret)).toBeNull()
  })

  it('returns null for a non-numeric token', () => {
    expect(verifyTotp('abcdef', generateTotpSecret())).toBeNull()
  })
})
