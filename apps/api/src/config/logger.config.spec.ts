import { Writable } from 'node:stream'
import pinoHttp from 'pino-http'
import { describe, expect, it, vi } from 'vitest'
import { pinoHttpOptions } from './logger.config'

describe('pinoHttpOptions', () => {
  it('redacts request credentials and sensitive fields from log output', () => {
    let output = ''
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString()
        callback()
      },
    })
    const logger = pinoHttp(pinoHttpOptions, stream).logger
    const secrets = {
      password: 'password-secret',
      otp: 'otp-secret',
      token: 'token-secret',
      refreshToken: 'refresh-token-secret',
    }

    logger.info({
      req: {
        headers: {
          authorization: 'Bearer authorization-secret',
          cookie: 'session=cookie-secret',
        },
      },
      payload: {
        nested: {
          credentials: secrets,
        },
      },
    })

    expect(output).not.toContain('authorization-secret')
    expect(output).not.toContain('cookie-secret')
    Object.values(secrets).forEach((secret) => expect(output).not.toContain(secret))
    expect(output).toContain('[REDACTED]')
  })

  it('uses an incoming request id and returns it to the client', () => {
    const response = {
      setHeader: vi.fn(),
    }

    expect(
      pinoHttpOptions.genReqId?.(
        { headers: { 'x-request-id': 'incoming-request-id' } } as never,
        response as never,
      ),
    ).toBe('incoming-request-id')
    expect(response.setHeader).toHaveBeenCalledWith('x-request-id', 'incoming-request-id')
  })
})
