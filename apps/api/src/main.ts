import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import cookie from '@fastify/cookie'
import { AppModule } from './app.module.js'
import { GlobalExceptionFilter } from './common/filters/global-exception.filter.js'

async function bootstrap() {
  const trustProxy = process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1'

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: 50 * 1024 * 1024,
      logger: process.env.NODE_ENV !== 'production',
      trustProxy,
    }),
  )

  await app.register(helmet as unknown as Parameters<typeof app.register>[0])
  await app.register(cookie as unknown as Parameters<typeof app.register>[0])

  const AUTH_STRICT_PATHS = new Set([
    '/auth/login',
    '/auth/setup',
    '/auth/account/username',
    '/auth/account/password',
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
      if (AUTH_STRICT_PATHS.has(path)) return `auth:${request.ip}`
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

  const port = process.env.PORT ?? 3000
  await app.listen(port, '0.0.0.0')
  console.log(`API running on port ${port}`)
}

bootstrap()
