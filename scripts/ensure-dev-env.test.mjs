import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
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

function runEnsureDevEnv(projectDir) {
  return execFileAsync(scriptPath, [], {
    env: { ...process.env, RSSTUBE_PROJECT_DIR: projectDir },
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
