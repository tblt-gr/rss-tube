import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ensureDevEnv } from './ensure-dev-env.mjs'

const tokenPattern = /^[a-f0-9]{64}$/

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-dev-env-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

function parseEnv(content) {
  return Object.fromEntries(
    content
      .trim()
      .split('\n')
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.split(/=(.*)/s).slice(0, 2)),
  )
}

test('creates .env.dev with matching API and Vite tokens', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.dev.example'),
      [
        'POSTGRES_USER=rsstube',
        'POSTGRES_PASSWORD=devpassword',
        'POSTGRES_DB=rsstube',
        'DATABASE_URL=postgresql://rsstube:devpassword@localhost:5432/rsstube',
        'API_TOKEN=changeme',
        'GOOGLE_API_KEY=',
      ].join('\n'),
    )

    const result = await ensureDevEnv(projectDir)
    const values = parseEnv(await readFile(join(projectDir, '.env.dev'), 'utf8'))

    assert.equal(result.created, true)
    assert.match(values.API_TOKEN, tokenPattern)
    assert.match(values.POSTGRES_PASSWORD, tokenPattern)
    assert.match(values.JWT_SECRET, tokenPattern)
    assert.match(values.TOTP_ENCRYPTION_KEY, tokenPattern)
    assert.equal(
      values.DATABASE_URL,
      `postgresql://rsstube:${values.POSTGRES_PASSWORD}@localhost:5432/rsstube`,
    )
    assert.equal(values.GOOGLE_API_KEY, '')
  })
})

test('does not overwrite an existing .env.dev', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev.example'), 'API_TOKEN=changeme\n')
    await writeFile(join(projectDir, '.env.dev'), 'API_TOKEN=existing\n')

    const result = await ensureDevEnv(projectDir)

    assert.equal(result.created, false)
    assert.equal(await readFile(join(projectDir, '.env.dev'), 'utf8'), 'API_TOKEN=existing\n')
  })
})
