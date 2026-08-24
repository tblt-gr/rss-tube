import { Body, Controller, Module, Post } from '@nestjs/common'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { NestFactory } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import type { OpenAPIObject, OperationObject, ResponseObject } from '@nestjs/swagger'
import { ApiBody } from '@nestjs/swagger'
import { createZodDto } from 'nestjs-zod'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createOpenApiDocument, setupOpenApi } from '@config/openapi'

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

type DocumentOperation = {
  method: string
  path: string
  operation: OperationObject
}

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'] as const
const PUBLIC_OPERATIONS = new Set([
  'GET /health',
  'GET /auth/status',
  'POST /auth/setup',
  'POST /auth/login',
  'POST /auth/logout',
])
const COOKIE_AUTH_OPERATIONS = new Set(['POST /auth/refresh'])

function listOperations(document: OpenAPIObject): DocumentOperation[] {
  return Object.entries(document.paths).flatMap(([path, pathItem]) =>
    HTTP_METHODS.flatMap((method) => {
      const operation = pathItem?.[method] as OperationObject | undefined
      return operation ? [{ method: method.toUpperCase(), path, operation }] : []
    }),
  )
}

function responseSchema(response: ResponseObject) {
  const mediaType = Object.values(response.content ?? {})[0]
  return mediaType?.schema
}

async function createTestApp(): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [ExampleModule] }).compile()
  return moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
}

describe('application OpenAPI document', () => {
  let app: NestFastifyApplication
  let document: OpenAPIObject

  beforeAll(async () => {
    process.env.NODE_ENV = 'test'
    process.env.AUTH_ENABLED = 'false'
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/rsstube_test'

    const { AppModule } = await import('../app.module')
    app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
      logger: false,
      preview: true,
    })
    document = createOpenApiDocument(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('generates the specification from the real AppModule without starting the application', () => {
    expect(listOperations(document)).toHaveLength(83)
    expect(document.paths['/videos']?.get).toBeDefined()
    expect(document.paths['/data/import-all-stream']?.post).toBeDefined()
  })

  it('requires Bearer authentication on every protected route and on no public route', () => {
    for (const { method, path, operation } of listOperations(document)) {
      const key = `${method} ${path}`
      if (COOKIE_AUTH_OPERATIONS.has(key)) {
        expect(operation.security, key).toEqual([{ refreshCookie: [] }])
      } else if (PUBLIC_OPERATIONS.has(key)) {
        expect(operation.security, key).toBeUndefined()
      } else {
        expect(operation.security, key).toEqual([{ bearer: [] }])
      }
    }
  })

  it('documents a schema for every response body and no body for 202 and 204 responses', () => {
    for (const { method, path, operation } of listOperations(document)) {
      const successResponses = Object.entries(operation.responses).filter(([status]) =>
        /^2\d\d$/.test(status),
      )

      expect(successResponses.length, `${method} ${path}`).toBeGreaterThan(0)
      for (const [status, responseOrReference] of successResponses) {
        const response = responseOrReference as ResponseObject
        if (status === '202' || status === '204') {
          expect(response.content, `${method} ${path} ${status}`).toBeUndefined()
        } else {
          expect(responseSchema(response), `${method} ${path} ${status}`).toBeDefined()
        }
      }
    }
  })

  it('reuses the global error schema on every operation', () => {
    for (const { method, path, operation } of listOperations(document)) {
      const errorResponse = operation.responses.default as ResponseObject
      expect(errorResponse, `${method} ${path}`).toBeDefined()
      expect(responseSchema(errorResponse), `${method} ${path}`).toEqual({
        $ref: '#/components/schemas/ApiErrorResponseDto',
      })
    }

    expect(document.components?.schemas?.ApiErrorResponseDto).toMatchObject({
      type: 'object',
      required: ['statusCode', 'message'],
      properties: {
        statusCode: { type: 'integer' },
        message: { oneOf: expect.any(Array) },
      },
    })
    expect(document.components?.securitySchemes?.refreshCookie).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'refresh_token',
    })
  })

  it('keeps Zod request constraints in the generated input schemas', () => {
    const setupRequest = document.paths['/auth/setup']?.post?.requestBody as {
      content: { 'application/json': { schema: { $ref: string } } }
    }
    expect(setupRequest.content['application/json'].schema.$ref).toBe(
      '#/components/schemas/SetupBodyDto',
    )
    expect(document.components?.schemas?.SetupBodyDto).toMatchObject({
      required: ['username', 'password'],
      properties: {
        username: { type: 'string', minLength: 1, maxLength: 100 },
        password: { type: 'string', minLength: 8 },
      },
    })
    expect(document.components?.schemas?.SetupBodyDto).toMatchObject({
      properties: {
        password: {
          description: 'At least 8 characters and at most 72 UTF-8 bytes',
        },
      },
    })
    const videoQueryParameters = document.paths['/videos']?.get?.parameters as {
      name: string
    }[]
    expect(videoQueryParameters.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['page', 'limit', 'categoryId', 'hideWatched', 'sort']),
    )
  })

  it('documents alternative and streaming responses', () => {
    expect(
      responseSchema(document.paths['/channels']?.get?.responses['200'] as ResponseObject),
    ).toMatchObject({ oneOf: expect.any(Array) })
    expect(
      responseSchema(document.paths['/playlists/{slug}']?.get?.responses['200'] as ResponseObject),
    ).toMatchObject({ oneOf: expect.any(Array) })

    const streamResponses = document.paths['/data/import-all-stream']?.post?.responses
    expect(streamResponses?.['200']).toMatchObject({
      content: {
        'text/event-stream': {
          schema: { type: 'string' },
          examples: {
            progress: expect.any(Object),
            complete: expect.any(Object),
            error: expect.any(Object),
          },
        },
      },
    })
    expect(document.components?.schemas).toMatchObject({
      ImportProgressEventDto: expect.any(Object),
      ImportCompleteEventDto: expect.any(Object),
      ImportErrorEventDto: expect.any(Object),
    })
    expect(streamResponses?.['400']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ApiErrorResponseDto' },
        },
      },
    })
  })

  it('documents the actual 201, 202, and 204 statuses', () => {
    expect(document.paths['/categories']?.post?.responses['201']).toBeDefined()
    expect(document.paths['/channels/refresh-all-metadata']?.post?.responses['202']).toBeDefined()
    expect(document.paths['/videos/{id}/like']?.post?.responses['204']).toBeDefined()
    expect(document.paths['/auth/logout']?.post?.responses['204']).toBeDefined()
  })

  it('documents the refresh cookie lifecycle', () => {
    expect(document.paths['/auth/login']?.post?.responses['200']).toMatchObject({
      headers: { 'Set-Cookie': expect.any(Object) },
    })
    expect(document.paths['/auth/refresh']?.post).toMatchObject({
      security: [{ refreshCookie: [] }],
      responses: { '200': { headers: { 'Set-Cookie': expect.any(Object) } } },
    })
    expect(document.paths['/auth/logout']?.post?.responses['204']).toMatchObject({
      headers: { 'Set-Cookie': expect.any(Object) },
    })
    expect(document.paths['/auth/account/password']?.patch?.responses['204']).toMatchObject({
      headers: { 'Set-Cookie': expect.any(Object) },
    })
  })
})

describe('OpenAPI routes', () => {
  it('serves the UI and JSON document in development', async () => {
    const app = await createTestApp()

    expect(setupOpenApi(app, 'development')).toBe(true)
    await app.init()

    const uiResponse = await app.inject({ method: 'GET', url: '/docs' })
    const specResponse = await app.inject({ method: 'GET', url: '/docs/openapi.json' })

    expect(uiResponse.statusCode).toBe(200)
    expect(uiResponse.body).toContain('Swagger UI')
    expect(specResponse.statusCode).toBe(200)

    await app.close()
  })

  it('does not register either documentation route in production', async () => {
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
