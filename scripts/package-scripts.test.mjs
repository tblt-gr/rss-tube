import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

test('dev:api applies database migrations before starting the API watcher', () => {
  assert.equal(
    packageJson.scripts['dev:api'],
    './scripts/ensure-dev-env.sh && pnpm --filter api exec prisma migrate deploy && pnpm --filter api dev',
  )
})

test('prepare installs the tracked git hooks without ever failing the install', () => {
  assert.equal(
    packageJson.scripts.prepare,
    'if [ -f ./scripts/install-git-hooks.sh ]; then sh ./scripts/install-git-hooks.sh || true; fi',
  )
})

test('release:prepare delegates to the release preparation command', () => {
  assert.equal(packageJson.scripts['release:prepare'], './scripts/release.sh prepare')
})

test('release:tag delegates to the release tagging command', () => {
  assert.equal(packageJson.scripts['release:tag'], './scripts/release.sh tag')
})

test('docker:backup delegates to the backup script', () => {
  assert.equal(packageJson.scripts['docker:backup'], './scripts/backup.sh docker')
})

test('dev:backup delegates to the backup script', () => {
  assert.equal(packageJson.scripts['dev:backup'], './scripts/backup.sh dev')
})

test('docker:restore delegates to the restore script', () => {
  assert.equal(packageJson.scripts['docker:restore'], './scripts/restore.sh docker')
})

test('dev:restore delegates to the restore script', () => {
  assert.equal(packageJson.scripts['dev:restore'], './scripts/restore.sh dev')
})

test('docker:clear delegates to the clear script', () => {
  assert.equal(packageJson.scripts['docker:clear'], './scripts/clear.sh docker')
})

test('dev:clear delegates to the clear script', () => {
  assert.equal(packageJson.scripts['dev:clear'], './scripts/clear.sh dev')
})
