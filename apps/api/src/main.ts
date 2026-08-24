import { NestFactory } from '@nestjs/core'
import { ConfigService } from '@nestjs/config'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import cookie from '@fastify/cookie'
import { Logger } from 'nestjs-pino'
import { AppModule } from './app.module'
import { GlobalExceptionFilter } from '@common/filters/global-exception.filter'
import { setupOpenApi } from '@config/openapi'
import type { Env } from '@config/env.schema'
import { generateRequestId, propagateRequestId, requestIdHeader } from '@config/logger.config'

const NORMAL_BODY_LIMIT = 1024 * 1024
const IMPORT_BODY_LIMIT = 100 * 1024 * 1024
const IMPORT_PATHS = new Set(['/data/import-all-stream', '/data/import-settings'])

async function bootstrap() {
  const trustProxy = process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1'

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: NORMAL_BODY_LIMIT,
      genReqId: generateRequestId,
      requestIdHeader,
      trustProxy,
    }),
    { bufferLogs: true },
  )

  app.useLogger(app.get(Logger))
  app.getHttpAdapter().getInstance().addHook('onRequest', propagateRequestId)

  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRoute', (routeOptions: { url: string; bodyLimit?: number }) => {
      if (IMPORT_PATHS.has(routeOptions.url)) {
        routeOptions.bodyLimit = IMPORT_BODY_LIMIT
      }
    })

  await app.register(helmet as unknown as Parameters<typeof app.register>[0])
  await app.register(cookie as unknown as Parameters<typeof app.register>[0])

  const AUTH_STRICT_PATHS = new Set([
    '/auth/login',
    '/auth/setup',
    '/auth/account/username',
    '/auth/account/password',
    '/auth/totp/setup',
    '/auth/totp/verify',
    '/auth/totp/disable',
    '/auth/totp/regenerate-recovery-codes',
  ])
  const REFRESH_PATH = '/auth/refresh'
  const pathOf = (url: string) => url.split('?')[0]

  await app.register(rateLimit as unknown as Parameters<typeof app.register>[0], {
    global: true,
    max: async (request: { url: string }) => {
      const path = pathOf(request.url)
      if (AUTH_STRICT_PATHS.has(path)) return 10
      if (path === REFRESH_PATH) return 60
      return 300
    },
    keyGenerator: (request: { url: string; ip: string }) => {
      const path = pathOf(request.url)
      if (AUTH_STRICT_PATHS.has(path)) return `auth:${path}:${request.ip}`
      if (path === REFRESH_PATH) return `refresh:${request.ip}`
      return request.ip
    },
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({ statusCode: 429, message: 'Too Many Requests' }),
  })

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  })

  app.useGlobalFilters(new GlobalExceptionFilter())

  const configService = app.get(ConfigService<Env>)
  setupOpenApi(app, configService.get('NODE_ENV'))

  const port = process.env.PORT ?? 3000
  await app.listen(port, '0.0.0.0')
  app.get(Logger).log(`API running on port ${port}`)
}

bootstrap()
