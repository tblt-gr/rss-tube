import { randomUUID } from 'node:crypto'
import type { FastifyReply, FastifyRequest, HookHandlerDoneFunction } from 'fastify'
import type { Options } from 'pino-http'

export const requestIdHeader = 'x-request-id'

type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'

const sensitiveFields = ['password', 'otp', 'token', 'refreshToken']
const sensitiveFieldNames = new Set(sensitiveFields.map((field) => field.toLowerCase()))
const redactionPaths = sensitiveFields.flatMap((field) => [
  field,
  `*.${field}`,
  `*.*.${field}`,
  `*.*.*.${field}`,
  `*.*.*.*.${field}`,
])

function redactSensitiveFields(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (typeof value !== 'object' || value === null) return value
  if (
    value instanceof Error ||
    value instanceof Date ||
    value instanceof RegExp ||
    Buffer.isBuffer(value)
  ) {
    return value
  }

  const cached = seen.get(value)
  if (cached) return cached

  if (Array.isArray(value)) {
    const redacted: unknown[] = []
    seen.set(value, redacted)
    value.forEach((nestedValue) => redacted.push(redactSensitiveFields(nestedValue, seen)))
    return redacted
  }

  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return value

  const redacted: Record<string, unknown> = {}
  seen.set(value, redacted)

  Object.entries(value).forEach(([key, nestedValue]) => {
    redacted[key] = sensitiveFieldNames.has(key.toLowerCase())
      ? '[REDACTED]'
      : redactSensitiveFields(nestedValue, seen)
  })

  return redacted
}

function redactRequestUrl(url: string | undefined): string | undefined {
  if (!url) return url
  const queryIndex = url.indexOf('?')
  return queryIndex === -1 ? url : `${url.slice(0, queryIndex)}?[REDACTED]`
}

export function generateRequestId(): string {
  return randomUUID()
}

export function propagateRequestId(
  request: FastifyRequest,
  reply: FastifyReply,
  done: HookHandlerDoneFunction,
): void {
  reply.header(requestIdHeader, request.id)
  done()
}

function defaultLogLevel(nodeEnv: string | undefined): LogLevel {
  if (nodeEnv === 'development') return 'debug'
  if (nodeEnv === 'test') return 'silent'
  return 'info'
}

export function createPinoHttpOptions(nodeEnv: string | undefined, logLevel?: LogLevel): Options {
  return {
    level: logLevel ?? defaultLogLevel(nodeEnv),
    transport:
      nodeEnv === 'development'
        ? {
            target: 'pino-pretty',
          }
        : undefined,
    quietReqLogger: true,
    quietResLogger: true,
    customLogLevel(_request, response, error) {
      if (error || response.statusCode >= 500) return 'error'
      if (response.statusCode >= 400) return 'warn'
      return nodeEnv === 'production' ? 'silent' : 'info'
    },
    customSuccessObject(request, response, value) {
      return {
        req: { method: request.method, url: redactRequestUrl(request.url) },
        res: { statusCode: response.statusCode },
        responseTime: value.responseTime,
      }
    },
    customErrorObject(request, response, error, value) {
      return {
        req: { method: request.method, url: redactRequestUrl(request.url) },
        res: { statusCode: response.statusCode },
        err: error,
        responseTime: value.responseTime,
      }
    },
    wrapSerializers: false,
    serializers: {
      req(request) {
        return {
          ...request,
          url: redactRequestUrl(request.url),
          query: undefined,
        }
      },
      res(response) {
        return { statusCode: response.statusCode }
      },
      err(error) {
        return { type: error.name, message: error.message, stack: error.stack }
      },
    },
    formatters: {
      log(object) {
        return redactSensitiveFields(object) as Record<string, unknown>
      },
    },
    genReqId(request, response) {
      const header = request.headers[requestIdHeader]
      const requestId =
        typeof header === 'string' && header.length > 0 ? header : generateRequestId()

      response.setHeader(requestIdHeader, requestId)
      return requestId
    },
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', ...redactionPaths],
      censor: '[REDACTED]',
    },
  }
}
