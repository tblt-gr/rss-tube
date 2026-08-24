import { randomUUID } from 'node:crypto'
import type { FastifyReply, FastifyRequest, HookHandlerDoneFunction } from 'fastify'
import type { Options } from 'pino-http'

export const requestIdHeader = 'x-request-id'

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

export function createPinoHttpOptions(nodeEnv: string | undefined): Options {
  return {
    transport:
      nodeEnv === 'development'
        ? {
            target: 'pino-pretty',
          }
        : undefined,
    quietReqLogger: true,
    serializers: {
      req(request) {
        return {
          ...request,
          url: redactRequestUrl(request.url),
          query: undefined,
        }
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
