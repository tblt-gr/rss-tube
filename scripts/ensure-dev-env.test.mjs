import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const tokenPattern = /^[a-f0-9]{64}$/
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'ensure-dev-env.sh')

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

async function mode(path) {
  return ((await stat(path)).mode & 0o777).toString(8)
}

async function runEnsureDevEnv(projectDir, volumes = '') {
  const binDir = join(projectDir, 'bin')
  await mkdir(binDir, { recursive: true })
  await writeFile(
    join(binDir, 'docker'),
    [
      '#!/bin/sh',
      'case " $RSSTUBE_FAKE_VOLUMES " in *" $3 "*) exit 0 ;; esac',
      'exit 1',
    ].join('\n'),
  )
  await chmod(join(binDir, 'docker'), 0o755)

  return execFileAsync(scriptPath, [], {
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_PROJECT_DIR: projectDir,
      RSSTUBE_FAKE_VOLUMES: volumes,
    },
  })
}

test('creates .env.dev with generated secrets', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.dev.example'),
      [
        'POSTGRES_USER=rsstube',
        'POSTGRES_PASSWORD=devpassword',
        'POSTGRES_DB=rsstube',
        'DATABASE_URL=postgresql://rsstube:devpassword@localhost:5432/rsstube',
        'GOOGLE_API_KEY=',
        '',
      ].join('\n'),
    )

    const { stdout } = await runEnsureDevEnv(projectDir)
    const values = parseEnv(await readFile(join(projectDir, '.env.dev'), 'utf8'))

    assert.match(stdout, /Created \.env\.dev/)
    assert.match(values.POSTGRES_PASSWORD, tokenPattern)
    assert.match(values.JWT_SECRET, tokenPattern)
    assert.match(values.TOTP_ENCRYPTION_KEY, tokenPattern)
    assert.equal(
      values.DATABASE_URL,
      `postgresql://rsstube:${values.POSTGRES_PASSWORD}@localhost:5432/rsstube`,
    )
    assert.equal(values.GOOGLE_API_KEY, '')
    assert.equal(await mode(join(projectDir, '.env.dev')), '600')
  })
})

test('restricts the permissions of an existing .env.dev', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev.example'), 'POSTGRES_PASSWORD=changeme\n')
    await writeFile(join(projectDir, '.env.dev'), 'POSTGRES_PASSWORD=existing\n', { mode: 0o644 })

    await runEnsureDevEnv(projectDir)

    assert.equal(await mode(join(projectDir, '.env.dev')), '600')
  })
})

test('does not overwrite an existing .env.dev', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev.example'), 'POSTGRES_PASSWORD=changeme\n')
    await writeFile(join(projectDir, '.env.dev'), 'POSTGRES_PASSWORD=existing\n')

    const { stdout } = await runEnsureDevEnv(projectDir)

    assert.match(stdout, /already exists/)
    assert.equal(
      await readFile(join(projectDir, '.env.dev'), 'utf8'),
      'POSTGRES_PASSWORD=existing\n',
    )
  })
})

test('refuses to start on an empty database when only the PostgreSQL 16 dev volume exists', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev.example'), 'POSTGRES_PASSWORD=changeme\n')

    await assert.rejects(runEnsureDevEnv(projectDir, 'rsstube_postgres_dev_data'), (error) => {
      assert.match(error.stderr, /Upgrading PostgreSQL 16 to 18/)
      assert.match(error.stderr, /docker volume create rsstube_postgres18_dev_data/)
      return true
    })
    await assert.rejects(readFile(join(projectDir, '.env.dev'), 'utf8'), { code: 'ENOENT' })
  })
})

test('proceeds once the PostgreSQL 18 dev volume exists next to the old one', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev.example'), 'POSTGRES_PASSWORD=changeme\n')

    const { stdout } = await runEnsureDevEnv(
      projectDir,
      'rsstube_postgres_dev_data rsstube_postgres18_dev_data',
    )

    assert.match(stdout, /Created \.env\.dev/)
  })
})
