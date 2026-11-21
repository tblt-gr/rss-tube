import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

const compose = await read('docker-compose.yml')
const dockerfile = await read('docker/backup/Dockerfile')
const envTemplate = await read('.env.docker.example')
const dependabot = await read('.github/dependabot.yml')

const servicesSection = compose.split(/^volumes:$/m)[0]
const backup = compose.split(/^ {2}backup:$/m)[1]?.split(/^(?: {2}\w|\S)/m)[0] ?? ''
const healthcheck = backup.split(/^ {4}healthcheck:$/m)[1]?.split(/^ {0,4}\S/m)[0] ?? ''

test('builds the backup image from its own Dockerfile', () => {
  assert.match(backup, /^ {4}build:$/m)
  assert.match(backup, /^ {6}dockerfile: docker\/backup\/Dockerfile$/m)
  assert.match(backup, /^ {4}image: rsstube-backup$/m)
})

test('keeps the backup script inside the image instead of bind-mounting it', () => {
  assert.doesNotMatch(compose, /backup-loop\.sh:/)
  assert.match(dockerfile, /^COPY .*scripts\/backup-loop\.sh \/usr\/local\/bin\/backup-loop\.sh$/m)
  assert.match(dockerfile, /^ENTRYPOINT \["\/usr\/local\/bin\/backup-loop\.sh"\]$/m)
})

test('starts the backup image from the same pinned postgres image as the database', () => {
  const database = compose.match(/^ {2}postgres:\n(?:.*\n)*? {4}image: (\S+)$/m)?.[1]
  const base = dockerfile.match(/^FROM (\S+)/m)?.[1]

  assert.match(database, /^postgres:16-alpine@sha256:[a-f0-9]{64}$/)
  assert.equal(base, database)
})

test('has no bind mount unless BACKUP_PATH opts into one', () => {
  const mounts = [...servicesSection.matchAll(/^ {6}- (\S+:\/\S+)$/gm)].map((match) => match[1])

  assert.deepEqual(mounts, [
    'postgres_data:/var/lib/postgresql/data',
    '${BACKUP_PATH:-backups}:/backups',
  ])
})

test('stores the dumps in a named volume by default', () => {
  const volumes = compose.split(/^volumes:$/m)[1]?.split(/^\S/m)[0] ?? ''

  assert.match(volumes, /^ {2}backups:\n {4}name: rsstube_backups$/m)
})

test('turns unhealthy when the backup loop stalls', () => {
  assert.match(
    healthcheck,
    /^ {6}test: \['CMD', '\/usr\/local\/bin\/backup-loop\.sh', 'healthcheck'\]$/m,
  )
  assert.match(healthcheck, /^ {6}start_period: \d+s$/m)
})

test('does not default BACKUP_PATH in the env template, which would force a bind mount', () => {
  assert.doesNotMatch(envTemplate, /^BACKUP_PATH=/m)
  assert.match(envTemplate, /^# BACKUP_PATH=/m)
})

test('keeps Dependabot watching the pinned base image of the backup Dockerfile', () => {
  assert.match(dependabot, /package-ecosystem: docker\n {4}directory: \/docker\/backup$/m)
})
