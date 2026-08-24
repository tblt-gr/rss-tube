import { EventEmitter } from 'node:events'
import { Writable } from 'node:stream'
import pinoHttp from 'pino-http'
import { describe, expect, it, vi } from 'vitest'
import { createPinoHttpOptions } from './logger.config'

describe('createPinoHttpOptions', () => {
  it('redacts request credentials and sensitive fields from log output', () => {
    let output = ''
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString()
        callback()
      },
    })
    const logger = pinoHttp(createPinoHttpOptions('production'), stream).logger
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
          credentials: {
            deeper: {
              values: secrets,
            },
          },
        },
      },
    })

    expect(output).not.toContain('authorization-secret')
    expect(output).not.toContain('cookie-secret')
    Object.values(secrets).forEach((secret) => expect(output).not.toContain(secret))
    expect(output).toContain('[REDACTED]')
  })

  it('redacts request URLs and binds the propagated request id to emitted logs', () => {
    let output = ''
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString()
        callback()
      },
    })
    const middleware = pinoHttp(createPinoHttpOptions('production'), stream)
    const request = Object.assign(new EventEmitter(), {
      headers: { 'x-request-id': 'incoming-request-id' },
      method: 'GET',
      url: '/health?token=query-token-secret&safe=value',
      socket: { remoteAddress: '127.0.0.1', remotePort: 12345 },
    })
    const responseHeaders = new Map<string, string>()
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
      headersSent: true,
      setHeader(name: string, value: string) {
        responseHeaders.set(name, value)
      },
      getHeaders() {
        return Object.fromEntries(responseHeaders)
      },
    })

    middleware(request as never, response as never)
    const requestLogger = request as typeof request & {
      log: { info(object: object, message: string): void }
    }
    requestLogger.log.info(
      { payload: { nested: { token: 'service-token-secret' } } },
      'service log',
    )
    response.emit('finish')
    const logs = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)

    expect(responseHeaders.get('x-request-id')).toBe('incoming-request-id')
    expect(output).not.toContain('query-token-secret')
    expect(output).not.toContain('service-token-secret')
    expect(logs).not.toHaveLength(0)
    expect(logs.every((log) => log.reqId === 'incoming-request-id')).toBe(true)
    expect(logs.find((log) => log.req)).toMatchObject({
      req: { url: '/health?[REDACTED]' },
    })
  })

  it('generates a request id when the incoming header is absent', () => {
    const response = {
      setHeader: vi.fn(),
    }
    const options = createPinoHttpOptions('production')
    const requestId = options.genReqId?.({ headers: {} } as never, response as never)

    expect(requestId).toMatch(/^[0-9a-f-]{36}$/)
    expect(response.setHeader).toHaveBeenCalledWith('x-request-id', requestId)
  })

  it('uses pretty output only in development', () => {
    expect(createPinoHttpOptions('development').transport).toMatchObject({
      target: 'pino-pretty',
    })
    expect(createPinoHttpOptions('production').transport).toBeUndefined()
  })
})
