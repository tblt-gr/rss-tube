import { randomUUID } from 'node:crypto'
import type { Options } from 'pino-http'

const sensitiveFields = ['password', 'otp', 'token', 'refreshToken']
const redactionPaths = sensitiveFields.flatMap((field) => [
  field,
  `*.${field}`,
  `*.*.${field}`,
  `*.*.*.${field}`,
  `*.*.*.*.${field}`,
])

export const pinoHttpOptions: Options = {
  transport:
    process.env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
        }
      : undefined,
  genReqId(request, response) {
    const header = request.headers['x-request-id']
    const requestId = typeof header === 'string' && header.length > 0 ? header : randomUUID()

    response.setHeader('x-request-id', requestId)
    return requestId
  },
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', ...redactionPaths],
    censor: '[REDACTED]',
  },
}
