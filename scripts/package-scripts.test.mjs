import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

test('dev:api applies database migrations before starting the API watcher', () => {
  assert.equal(
    packageJson.scripts['dev:api'],
    'node scripts/ensure-dev-env.mjs && pnpm --filter api exec prisma migrate deploy && pnpm --filter api dev',
  )
})

test('docker:clear works with or without the docker env file', () => {
  assert.equal(
    packageJson.scripts['docker:clear'],
    "sh -c 'if [ -f .env.docker ]; then docker compose --env-file .env.docker down --volumes --remove-orphans; else docker compose --env-file .env.docker.example down --volumes --remove-orphans; fi && rm -f .env.docker && docker system prune --force'",
  )
})
