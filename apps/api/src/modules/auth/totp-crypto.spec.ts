import { describe, expect, it } from 'vitest'
import { decrypt, encrypt } from '@modules/auth/totp-crypto'

const KEY = 'a-very-long-totp-encryption-key-at-least-32-chars'

describe('totp-crypto', () => {
  it('round-trips a plaintext value', () => {
    const plaintext = 'JBSWY3DPEHPK3PXP'
    const encrypted = encrypt(plaintext, KEY)
    expect(encrypted).not.toBe(plaintext)
    expect(decrypt(encrypted, KEY)).toBe(plaintext)
  })

  it('produces a different ciphertext on each call', () => {
    const a = encrypt('secret', KEY)
    const b = encrypt('secret', KEY)
    expect(a).not.toBe(b)
    expect(decrypt(a, KEY)).toBe('secret')
    expect(decrypt(b, KEY)).toBe('secret')
  })

  it('returns ivHex:authTagHex:cipherHex format', () => {
    const parts = encrypt('value', KEY).split(':')
    expect(parts).toHaveLength(3)
    parts.forEach((p) => expect(p).toMatch(/^[0-9a-f]+$/))
  })

  it('fails to decrypt with a wrong key', () => {
    const encrypted = encrypt('value', KEY)
    expect(() => decrypt(encrypted, 'a-different-key-also-at-least-32-characters')).toThrow()
  })

  it('throws on malformed payload', () => {
    expect(() => decrypt('not-a-valid-payload', KEY)).toThrow()
  })
})
