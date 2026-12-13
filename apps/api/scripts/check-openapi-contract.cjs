process.env.NODE_ENV = 'test'
process.env.AUTH_ENABLED = 'false'
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/rsstube_test'

const assert = require('node:assert/strict')
const { NestFactory } = require('@nestjs/core')
const { FastifyAdapter } = require('@nestjs/platform-fastify')
const { AppModule } = require('../dist/apps/api/src/app.module.js')
const { createOpenApiDocument } = require('../dist/apps/api/src/config/openapi.js')

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']

const EXPECTED_BODY_OPERATIONS = [
  'DELETE /channels/{id}',
  'PATCH /auth/account/password',
  'PATCH /auth/account/username',
  'PATCH /categories/reorder',
  'PATCH /categories/{id}',
  'PATCH /categories/{id}/channels',
  'PATCH /categories/{id}/mute',
  'PATCH /channels/{channelId}/filters/{filterId}',
  'PATCH /channels/{id}',
  'PATCH /global-filters/{id}',
  'PATCH /history/sessions/{sessionId}/close',
  'PATCH /history/sessions/{sessionId}/heartbeat',
  'PATCH /playlists/{slug}',
  'PATCH /playlists/{slug}/thumbnail',
  'PATCH /playlists/{slug}/videos/reorder',
  'PATCH /playlists/{slug}/videos/{videoId}/position',
  'PATCH /settings',
  'PATCH /videos/{id}/hide',
  'PATCH /videos/{id}/position',
  'PATCH /videos/{videoId}/markers/{markerId}',
  'POST /auth/login',
  'POST /auth/setup',
  'POST /auth/totp/disable',
  'POST /auth/totp/regenerate-recovery-codes',
  'POST /auth/totp/verify',
  'POST /categories',
  'POST /channels',
  'POST /channels/{channelId}/filters',
  'POST /data/import-all-stream',
  'POST /data/import-settings',
  'POST /feed/refresh',
  'POST /global-filters',
  'POST /history/sessions',
  'POST /playlists',
  'POST /playlists/{slug}/videos',
  'POST /playlists/{slug}/videos/external',
  'POST /videos/external',
  'POST /videos/{videoId}/markers',
].sort()

function listOperations(document) {
  return Object.entries(document.paths).flatMap(([path, pathItem]) =>
    HTTP_METHODS.flatMap((method) => {
      const operation = pathItem?.[method]
      return operation ? [{ key: `${method.toUpperCase()} ${path}`, path, operation }] : []
    }),
  )
}

async function main() {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), {
    logger: false,
    preview: true,
  })

  try {
    const document = createOpenApiDocument(app)
    const operations = listOperations(document)

    assert.equal(operations.length, 85)
    assert.deepEqual(
      operations
        .filter(({ operation }) => operation.requestBody)
        .map(({ key }) => key)
        .sort(),
      EXPECTED_BODY_OPERATIONS,
    )

    for (const { key, path, operation } of operations) {
      const parameterKeys = (operation.parameters ?? []).map(
        (parameter) => `${parameter.in}:${parameter.name}`,
      )
      assert.equal(new Set(parameterKeys).size, parameterKeys.length, key)

      const expectedPathParameters = [...path.matchAll(/\{([^}]+)\}/g)]
        .map((match) => match[1])
        .sort()
      const documentedPathParameters = (operation.parameters ?? [])
        .filter((parameter) => parameter.in === 'path')
        .map((parameter) => parameter.name)
        .sort()
      assert.deepEqual(documentedPathParameters, expectedPathParameters, key)
    }

    const channelQueryParameters = document.paths['/channels'].get.parameters
      .filter((parameter) => parameter.in === 'query')
      .map((parameter) => parameter.name)
      .sort()
    assert.deepEqual(channelQueryParameters, ['limit', 'page', 'search'])

    const resolveQueryParameters = document.paths['/channels/resolve'].get.parameters
      .filter((parameter) => parameter.in === 'query')
      .map((parameter) => parameter.name)
    assert.deepEqual(resolveQueryParameters, ['input'])

    const videoQueryParameters = document.paths['/videos'].get.parameters.filter(
      (parameter) => parameter.in === 'query',
    )
    assert.deepEqual(
      videoQueryParameters.map((parameter) => parameter.name).sort(),
      [
        'categoryId',
        'channelId',
        'excludeWatched',
        'hideLive',
        'hideShorts',
        'hideWatched',
        'includeHidden',
        'includeMuted',
        'limit',
        'order',
        'page',
        'q',
        'sort',
      ],
    )
    assert.deepEqual(
      videoQueryParameters.find((parameter) => parameter.name === 'sort').schema.enum,
      ['publishedAt', 'createdAt', 'viewCount'],
    )
    assert.deepEqual(
      videoQueryParameters.find((parameter) => parameter.name === 'order').schema.enum,
      ['asc', 'desc'],
    )

    assert.deepEqual(document.paths['/auth/refresh'].post.security, [{ refreshCookie: [] }])
    assert.ok(document.paths['/auth/login'].post.responses['200'].headers['Set-Cookie'])
    assert.ok(document.paths['/auth/refresh'].post.responses['200'].headers['Set-Cookie'])
    assert.ok(document.paths['/auth/logout'].post.responses['204'].headers['Set-Cookie'])
    assert.ok(document.paths['/auth/account/password'].patch.responses['204'].headers['Set-Cookie'])

    assert.equal(
      document.components.schemas.SetupBodyDto.properties.password.description,
      'At least 8 characters and at most 72 UTF-8 bytes',
    )
    assert.equal(
      document.components.schemas.UpdatePasswordBodyDto.properties.confirmPassword.description,
      'Must match newPassword',
    )

    const stream = document.paths['/data/import-all-stream'].post.responses['200']
    assert.deepEqual(Object.keys(stream.content['text/event-stream'].examples).sort(), [
      'complete',
      'error',
      'progress',
    ])
    assert.ok(document.components.schemas.ImportProgressEventDto)
    assert.ok(document.components.schemas.ImportCompleteEventDto)
    assert.ok(document.components.schemas.ImportErrorEventDto)
  } finally {
    await app.close()
  }

  console.log('Compiled OpenAPI contract checks passed')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
