import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'export-backups.sh')
const dumpName = 'database-20260731-112505.sql.gz'

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-export-backups-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function mode(path) {
  return ((await stat(path)).mode & 0o777).toString(8)
}

async function createFakeDocker(projectDir, { backupContainer = true } = {}) {
  const binDir = join(projectDir, 'bin')
  await mkdir(binDir, { recursive: true })

  const script = [
    '#!/bin/sh',
    'echo "$*" >>"$RSSTUBE_DOCKER_LOG"',
    'case "$*" in',
    `  *"ps --all --quiet backup"*) ${backupContainer ? 'echo backup-id' : 'exit 0'} ;;`,
    `  *" cp "*) for destination; do :; done; echo "-- dump" >"$destination/${dumpName}" ;;`,
    'esac',
  ]

  const dockerPath = join(binDir, 'docker')
  await writeFile(dockerPath, script.join('\n'))
  await chmod(dockerPath, 0o755)

  return binDir
}

async function runExport(projectDir, { env = {}, ...options } = {}) {
  const binDir = await createFakeDocker(projectDir, options)
  const dockerLog = join(projectDir, 'docker.log')
  await writeFile(dockerLog, '')

  const result = await execFileAsync(scriptPath, [], {
    cwd: projectDir,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_PROJECT_DIR: projectDir,
      RSSTUBE_DOCKER_LOG: dockerLog,
      BACKUP_PATH: '',
      ...env,
    },
  })

  return { ...result, dockerLog: await readFile(dockerLog, 'utf8') }
}

test('copies the dumps out of the backup container into ./backups', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.docker'), 'POSTGRES_USER=rsstube\n', { mode: 0o600 })

    const { dockerLog } = await runExport(projectDir)

    assert.match(
      dockerLog,
      /compose --env-file \.env\.docker -f docker-compose\.yml cp backup:\/backups\/\. backups$/m,
    )
    assert.deepEqual(await readdir(join(projectDir, 'backups')), [dumpName])
  })
})

test('creates ./backups readable by its owner only', async () => {
  await withTempProject(async (projectDir) => {
    await runExport(projectDir)

    assert.equal(await mode(join(projectDir, 'backups')), '700')
  })
})

test('finds the backup container even when it is stopped', async () => {
  await withTempProject(async (projectDir) => {
    const { dockerLog } = await runExport(projectDir)

    assert.match(dockerLog, /ps --all --quiet backup$/m)
  })
})

test('falls back to the example env file when .env.docker is gone', async () => {
  await withTempProject(async (projectDir) => {
    const { dockerLog } = await runExport(projectDir)

    assert.match(dockerLog, /--env-file \.env\.docker\.example/)
  })
})

test('leaves the dumps alone when BACKUP_PATH already points at a host directory', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.docker'), 'BACKUP_PATH=/srv/rsstube-backups\n', {
      mode: 0o600,
    })

    const { stdout, dockerLog } = await runExport(projectDir)

    assert.match(stdout, /BACKUP_PATH is set: the dumps are already in \/srv\/rsstube-backups/)
    assert.doesNotMatch(dockerLog, / cp /)
    await assert.rejects(stat(join(projectDir, 'backups')))
  })
})

test('lets BACKUP_PATH from the shell win over .env.docker, as Compose does', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.docker'), 'POSTGRES_USER=rsstube\n', { mode: 0o600 })

    const { stdout, dockerLog } = await runExport(projectDir, {
      env: { BACKUP_PATH: '/mnt/backups' },
    })

    assert.match(stdout, /already in \/mnt\/backups/)
    assert.doesNotMatch(dockerLog, / cp /)
  })
})

test('fails when the stack has never been started', async () => {
  await withTempProject(async (projectDir) => {
    await assert.rejects(runExport(projectDir, { backupContainer: false }), (error) => {
      assert.equal(error.code, 1)
      assert.match(error.stderr, /backup container does not exist/)

      return true
    })
  })
})
