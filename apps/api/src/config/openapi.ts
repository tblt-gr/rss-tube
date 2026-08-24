import type { INestApplication } from '@nestjs/common'
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger'
import { cleanupOpenApiDoc, createZodDto } from 'nestjs-zod'
import { z } from 'zod'
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_SECURITY_NAME } from '@modules/auth/auth.constants'

export const OPENAPI_PATH = 'docs'

const ApiErrorResponseSchema = z.object({
  statusCode: z.number().int(),
  message: z.union([
    z.string(),
    z
      .object({
        code: z.string().optional(),
      })
      .passthrough(),
  ]),
})

export class ApiErrorResponseDto extends createZodDto(ApiErrorResponseSchema) {}

export function isOpenApiEnabled(nodeEnv: string | undefined): boolean {
  return nodeEnv === 'development'
}

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('RSSTube API')
    .setDescription('HTTP API for RSSTube clients')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addCookieAuth(
      REFRESH_COOKIE_NAME,
      {
        type: 'apiKey',
        description: 'HTTP-only refresh token cookie issued and rotated by the authentication API',
      },
      REFRESH_COOKIE_SECURITY_NAME,
    )
    .addGlobalResponse({
      status: 'default',
      description: 'Error response',
      type: ApiErrorResponseDto,
    })
    .build()

  return cleanupOpenApiDoc(SwaggerModule.createDocument(app, config))
}

export function setupOpenApi(app: INestApplication, nodeEnv: string | undefined): boolean {
  if (!isOpenApiEnabled(nodeEnv)) return false

  SwaggerModule.setup(OPENAPI_PATH, app, createOpenApiDocument(app), {
    jsonDocumentUrl: `${OPENAPI_PATH}/openapi.json`,
  })
  return true
}
