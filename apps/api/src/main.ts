import { HttpException, HttpStatus } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import cookie from '@fastify/cookie'
import { AppModule } from './app.module.js'
import { GlobalExceptionFilter } from './common/filters/global-exception.filter.js'

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: 25 * 1024 * 1024,
      logger: process.env.NODE_ENV !== 'production',
    }),
  )

  await app.register(helmet as unknown as Parameters<typeof app.register>[0])
  await app.register(cookie as unknown as Parameters<typeof app.register>[0])

  const AUTH_STRICT_PATHS = new Set(['/auth/login', '/auth/setup', '/auth/refresh'])
  const isAuthStrictPath = (url: string) => AUTH_STRICT_PATHS.has(url.split('?')[0])

  await app.register(rateLimit as unknown as Parameters<typeof app.register>[0], {
    global: true,
    max: async (request: { url: string }) => (isAuthStrictPath(request.url) ? 10 : 300),
    keyGenerator: (request: { url: string; ip: string }) =>
      isAuthStrictPath(request.url) ? `auth:${request.ip}` : request.ip,
    timeWindow: '1 minute',
    errorResponseBuilder: () =>
      new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS),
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
