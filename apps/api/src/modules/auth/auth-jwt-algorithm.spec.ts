import { createHmac } from 'crypto'
import { JwtService } from '@nestjs/jwt'
import { describe, expect, it } from 'vitest'
import { JWT_ALGORITHMS } from '@modules/auth/jwt-algorithms'

const SECRET = 'test-secret'

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function forgeToken(alg: string, sign: boolean): string {
  const header = base64url(JSON.stringify({ alg, typ: 'JWT' }))
  const payload = base64url(JSON.stringify({ sub: 1, ver: 0 }))
  const signingInput = `${header}.${payload}`
  if (!sign) {
    return `${signingInput}.`
  }
  const hmacAlg = alg === 'HS512' ? 'sha512' : 'sha256'
  const signature = base64url(createHmac(hmacAlg, SECRET).update(signingInput).digest())
  return `${signingInput}.${signature}`
}

describe('JWT algorithm pinning', () => {
  const jwtService = new JwtService({
    secret: SECRET,
    signOptions: { expiresIn: '15m', algorithm: JWT_ALGORITHMS[0] },
    verifyOptions: { algorithms: JWT_ALGORITHMS },
  })

  it('verifies a legitimately signed HS256 token', () => {
    const token = jwtService.sign({ sub: 1, ver: 0 })
    const payload = jwtService.verify<{ sub: number; ver: number }>(token)
    expect(payload.sub).toBe(1)
    expect(payload.ver).toBe(0)
  })

  it('rejects a token forged with alg:none', () => {
    const token = forgeToken('none', false)
    expect(() => jwtService.verify(token)).toThrow()
  })

  it('rejects a token signed with a non-pinned algorithm (HS512)', () => {
    const token = forgeToken('HS512', true)
    expect(() => jwtService.verify(token)).toThrow()
  })
})
