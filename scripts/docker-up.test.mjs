import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { test } from 'node:test'

const execFileAsync = promisify(execFile)
const tokenPattern = /^[a-f0-9]{64}$/
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'docker-up.sh')

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-docker-env-'))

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

async function createFakeDocker(projectDir) {
  const binDir = join(projectDir, 'bin')
  const logPath = join(projectDir, 'docker-args.log')
  await mkdir(binDir, { recursive: true })
  const dockerPath = join(binDir, 'docker')

  await writeFile(
    dockerPath,
    [
      '#!/bin/sh',
      'if [ "$1 $2" = "volume inspect" ]; then',
      '  case " ${RSSTUBE_FAKE_VOLUMES:-} " in *" $3 "*) exit 0 ;; esac',
      '  exit 1',
      'fi',
      'printf "%s\\n" "$*" > "$RSSTUBE_DOCKER_ARGS_LOG"',
    ].join('\n'),
  )
  await chmod(dockerPath, 0o755)

  return { binDir, logPath }
}

async function createFailingOpenSsl(projectDir) {
  const opensslPath = join(projectDir, 'bin', 'openssl')

  await mkdir(dirname(opensslPath), { recursive: true })
  await writeFile(opensslPath, ['#!/bin/sh', 'exit 1'].join('\n'))
  await chmod(opensslPath, 0o755)
}

async function runDockerUp(projectDir, extraEnv = {}) {
  const { binDir, logPath } = await createFakeDocker(projectDir)

  await execFileAsync(scriptPath, {
    cwd: projectDir,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_PROJECT_DIR: projectDir,
      RSSTUBE_DOCKER_ARGS_LOG: logPath,
      ...extraEnv,
    },
  })

  return readFile(logPath, 'utf8')
}

test('creates .env.docker from template with generated secrets and starts compose', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      [
        'POSTGRES_USER=rsstube',
        'POSTGRES_PASSWORD=generated_by_docker_up',
        'POSTGRES_DB=rsstube',
        'GOOGLE_API_KEY=',
        'CORS_ORIGIN=http://localhost:8080',
      ].join('\n'),
    )

    const dockerArgs = await runDockerUp(projectDir)
    const values = parseEnv(await readFile(join(projectDir, '.env.docker'), 'utf8'))

    assert.match(values.POSTGRES_PASSWORD, tokenPattern)
    assert.match(values.JWT_SECRET, tokenPattern)
    assert.match(values.TOTP_ENCRYPTION_KEY, tokenPattern)
    assert.equal(values.POSTGRES_USER, 'rsstube')
    assert.equal(values.POSTGRES_DB, 'rsstube')
    assert.equal(values.GOOGLE_API_KEY, '')
    assert.equal(values.CORS_ORIGIN, 'http://localhost:8080')
    assert.equal(dockerArgs.trim(), 'compose --env-file .env.docker up --build')
    assert.equal(await mode(join(projectDir, '.env.docker')), '600')
  })
})

test('refuses to start on an empty database when only the PostgreSQL 16 volume exists', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )

    await assert.rejects(
      runDockerUp(projectDir, { RSSTUBE_FAKE_VOLUMES: 'rsstube_postgres_data' }),
      (error) => {
        assert.match(error.stderr, /Upgrading PostgreSQL 16 to 18/)
        assert.match(error.stderr, /docker volume create rsstube_postgres18_data/)
        return true
      },
    )
    await assert.rejects(readFile(join(projectDir, 'docker-args.log'), 'utf8'), { code: 'ENOENT' })
  })
})

test('starts once the PostgreSQL 18 volume exists next to the old one', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )

    const dockerArgs = await runDockerUp(projectDir, {
      RSSTUBE_FAKE_VOLUMES: 'rsstube_postgres_data rsstube_postgres18_data',
    })

    assert.equal(dockerArgs.trim(), 'compose --env-file .env.docker up --build')
  })
})

test('starts on a fresh install where neither volume exists', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )

    const dockerArgs = await runDockerUp(projectDir)

    assert.equal(dockerArgs.trim(), 'compose --env-file .env.docker up --build')
  })
})

test('restricts the permissions of an existing .env.docker', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )
    await writeFile(join(projectDir, '.env.docker'), 'POSTGRES_PASSWORD=kept\n', { mode: 0o644 })

    await runDockerUp(projectDir)

    assert.equal(await mode(join(projectDir, '.env.docker')), '600')
  })
})

test('keeps existing values and backfills only missing secrets', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )
    await writeFile(join(projectDir, '.env.docker'), 'POSTGRES_PASSWORD=kept\n')

    await runDockerUp(projectDir)

    const values = parseEnv(await readFile(join(projectDir, '.env.docker'), 'utf8'))

    assert.equal(values.POSTGRES_PASSWORD, 'kept')
    assert.match(values.JWT_SECRET, tokenPattern)
    assert.match(values.TOTP_ENCRYPTION_KEY, tokenPattern)
  })
})

test('does not duplicate a secret that is already present', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )
    await writeFile(
      join(projectDir, '.env.docker'),
      ['POSTGRES_PASSWORD=kept', 'JWT_SECRET=mysecret'].join('\n'),
    )

    await runDockerUp(projectDir)

    const content = await readFile(join(projectDir, '.env.docker'), 'utf8')
    const occurrences = (key) => content.split('\n').filter((l) => l.startsWith(`${key}=`)).length

    assert.equal(occurrences('POSTGRES_PASSWORD'), 1)
    assert.equal(occurrences('JWT_SECRET'), 1)
    assert.equal(parseEnv(content).JWT_SECRET, 'mysecret')
  })
})

test('regenerates placeholder JWT_SECRET and TOTP_ENCRYPTION_KEY but keeps DB and token values', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      [
        'POSTGRES_PASSWORD=generated_by_docker_up',
        'JWT_SECRET=generated_by_docker_up_at_least_32_chars',
        'TOTP_ENCRYPTION_KEY=generated_by_docker_up_at_least_32_chars',
      ].join('\n'),
    )
    await writeFile(
      join(projectDir, '.env.docker'),
      [
        'POSTGRES_PASSWORD=kept',
        'JWT_SECRET=generated_by_docker_up_at_least_32_chars',
        'TOTP_ENCRYPTION_KEY=generated_by_docker_up_at_least_32_chars',
      ].join('\n'),
    )

    await runDockerUp(projectDir)
    const values = parseEnv(await readFile(join(projectDir, '.env.docker'), 'utf8'))

    assert.match(values.JWT_SECRET, tokenPattern)
    assert.match(values.TOTP_ENCRYPTION_KEY, tokenPattern)
    assert.equal(values.POSTGRES_PASSWORD, 'kept')
  })
})

test('falls back to /dev/urandom when openssl fails', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(
      join(projectDir, '.env.docker.example'),
      'POSTGRES_PASSWORD=generated_by_docker_up\n',
    )

    await createFailingOpenSsl(projectDir)
    await runDockerUp(projectDir)

    const values = parseEnv(await readFile(join(projectDir, '.env.docker'), 'utf8'))

    assert.match(values.POSTGRES_PASSWORD, tokenPattern)
  })
})
