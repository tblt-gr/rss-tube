import { EventEmitter } from 'node:events'
import { Writable } from 'node:stream'
import { Controller, Get, Logger as NestLogger } from '@nestjs/common'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { Logger as PinoLogger, LoggerModule } from 'nestjs-pino'
import pinoHttp from 'pino-http'
import { describe, expect, it, vi } from 'vitest'
import {
  createPinoHttpOptions,
  generateRequestId,
  propagateRequestId,
  requestIdHeader,
} from './logger.config'

@Controller()
class RequestIdTestController {
  private readonly logger = new NestLogger(RequestIdTestController.name)

  @Get()
  get(): { ok: true } {
    this.logger.log('request-scoped log')
    return { ok: true }
  }
}

class TestResponse extends EventEmitter {
  statusCode = 200
  readonly responseHeaders = new Map<string, string>()

  get headersSent(): boolean {
    return true
  }

  setHeader(name: string, value: string): void {
    this.responseHeaders.set(name, value)
  }

  getHeaders(): Record<string, string> {
    return Object.fromEntries(this.responseHeaders)
  }
}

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
    const middleware = pinoHttp(createPinoHttpOptions('test', 'trace'), stream)
    const request = Object.assign(new EventEmitter(), {
      headers: { 'x-request-id': 'incoming-request-id' },
      method: 'GET',
      url: '/health?token=query-token-secret&safe=value',
      socket: { remoteAddress: '127.0.0.1', remotePort: 12345 },
    })
    const response = new TestResponse()
    response.responseHeaders.set('content-security-policy', "default-src 'self'")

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

    expect(response.responseHeaders.get('x-request-id')).toBe('incoming-request-id')
    expect(output).not.toContain('query-token-secret')
    expect(output).not.toContain('service-token-secret')
    expect(logs).not.toHaveLength(0)
    expect(logs.every((log) => log.reqId === 'incoming-request-id')).toBe(true)
    expect(logs.find((log) => log.req)).toMatchObject({
      req: { method: 'GET', url: '/health?[REDACTED]' },
    })
    expect(logs.find((log) => log.res)).toMatchObject({
      res: { statusCode: 200 },
    })
    expect(output).not.toContain('content-security-policy')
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
    const developmentOptions = createPinoHttpOptions('development')

    expect(developmentOptions.level).toBe('debug')
    expect(developmentOptions.transport).toMatchObject({
      target: 'pino-pretty',
    })
    expect(createPinoHttpOptions('production').level).toBe('info')
    expect(createPinoHttpOptions('production').transport).toBeUndefined()
    expect(createPinoHttpOptions('test').level).toBe('silent')
    expect(createPinoHttpOptions('production', 'error').level).toBe('error')
  })

  it('silences successful HTTP requests in production and keeps failures', () => {
    const options = createPinoHttpOptions('production')
    const customLogLevel = options.customLogLevel

    expect(customLogLevel?.({} as never, { statusCode: 201 } as never)).toBe('silent')
    expect(customLogLevel?.({} as never, { statusCode: 404 } as never)).toBe('warn')
    expect(customLogLevel?.({} as never, { statusCode: 500 } as never)).toBe('error')
    expect(customLogLevel?.({} as never, { statusCode: 200 } as never, new Error('boom'))).toBe(
      'error',
    )
  })

  it('propagates request ids to Nest logs through the Fastify adapter', async () => {
    let output = ''
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString()
        callback()
      },
    })
    const moduleRef = await Test.createTestingModule({
      imports: [LoggerModule.forRoot({ pinoHttp: [createPinoHttpOptions('production'), stream] })],
      controllers: [RequestIdTestController],
    }).compile()
    const app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ genReqId: generateRequestId, requestIdHeader }),
      { bufferLogs: true },
    )
    app.useLogger(app.get(PinoLogger))
    app.getHttpAdapter().getInstance().addHook('onRequest', propagateRequestId)
    await app.init()

    const propagated = await app.inject({
      method: 'GET',
      url: '/',
      headers: { 'x-request-id': 'fastify-request-id' },
    })
    const generated = await app.inject({ method: 'GET', url: '/' })
    await app.close()
    const requestLogs = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((log) => log.msg === 'request-scoped log')

    expect(propagated.headers['x-request-id']).toBe('fastify-request-id')
    expect(propagated.json()).toEqual({ ok: true })
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
    expect(generated.json()).toEqual({ ok: true })
    expect(requestLogs).toEqual([
      expect.objectContaining({ reqId: 'fastify-request-id' }),
      expect.objectContaining({ reqId: generated.headers['x-request-id'] }),
    ])
  })
})
