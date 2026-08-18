import { Body, Controller, Module, Post } from '@nestjs/common'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { ApiBody } from '@nestjs/swagger'
import { createZodDto } from 'nestjs-zod'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { setupOpenApi } from '@config/openapi'

class ExampleBodyDto extends createZodDto(
  z.object({
    name: z.string().min(1),
  }),
) {}

@Controller('examples')
class ExampleController {
  @Post()
  @ApiBody({ type: ExampleBodyDto })
  create(@Body() body: ExampleBodyDto) {
    return body
  }
}

@Module({ controllers: [ExampleController] })
class ExampleModule {}

async function createTestApp(): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [ExampleModule] }).compile()
  return moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
}

describe('OpenAPI setup', () => {
  it('serves a navigable specification with Zod inputs and the shared error format in development', async () => {
    const app = await createTestApp()

    expect(setupOpenApi(app, 'development')).toBe(true)
    await app.init()

    const uiResponse = await app.inject({ method: 'GET', url: '/docs' })
    const specResponse = await app.inject({ method: 'GET', url: '/docs/openapi.json' })
    const document = specResponse.json()

    expect(uiResponse.statusCode).toBe(200)
    expect(uiResponse.body).toContain('Swagger UI')
    expect(specResponse.statusCode).toBe(200)
    expect(document.paths['/examples'].post.requestBody).toBeDefined()
    expect(document.paths['/examples'].post.responses.default).toBeDefined()
    expect(document.components.securitySchemes.bearer).toBeDefined()

    await app.close()
  })

  it('does not register the documentation routes in production', async () => {
    const app = await createTestApp()

    expect(setupOpenApi(app, 'production')).toBe(false)
    await app.init()

    const uiResponse = await app.inject({ method: 'GET', url: '/docs' })
    const specResponse = await app.inject({ method: 'GET', url: '/docs/openapi.json' })

    expect(uiResponse.statusCode).toBe(404)
    expect(specResponse.statusCode).toBe(404)

    await app.close()
  })
})
