import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'restore.sh')

const DUMP = 'COPY public.users (id) FROM stdin;\n1\n\\.\n'

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-restore-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function createFakeDocker(
  projectDir,
  {
    postgresRunning = true,
    apiRunning = true,
    migrateRunning = false,
    restoreFails = false,
    migrationFails = false,
    appliedMigration = '',
  } = {},
) {
  const binDir = join(projectDir, 'bin')
  await mkdir(binDir, { recursive: true })

  const script = [
    '#!/bin/sh',
    'echo "$*" >>"$RSSTUBE_DOCKER_LOG"',
    'case "$*" in',
    `  *"--quiet postgres"*) ${postgresRunning ? 'echo postgres-id' : 'exit 0'} ;;`,
    `  *"--quiet api"*) ${apiRunning ? 'echo api-id' : 'exit 0'} ;;`,
    `  *"--quiet backup"*) ${apiRunning ? 'echo backup-id' : 'exit 0'} ;;`,
    `  *"--quiet migrate"*) ${migrateRunning ? 'echo migrate-id' : 'exit 0'} ;;`,
    '  *pg_dump*) echo "-- dump" ;;',
    `  *_prisma_migrations*) ${appliedMigration ? `echo ${appliedMigration}` : 'exit 1'} ;;`,
    `  *single-transaction*) cat >>"$RSSTUBE_PSQL_INPUT"; ${restoreFails ? 'exit 1' : 'exit 0'} ;;`,
    `  *"exit-code-from migrate migrate"*) ${migrationFails ? 'exit 1' : 'exit 0'} ;;`,
    '  *exec*) cat >>"$RSSTUBE_PSQL_INPUT" ;;',
    'esac',
  ]

  const dockerPath = join(binDir, 'docker')
  await writeFile(dockerPath, script.join('\n'))
  await chmod(dockerPath, 0o755)

  return binDir
}

async function runRestore(projectDir, args, options = {}) {
  const binDir = await createFakeDocker(projectDir, options)
  const dockerLog = join(projectDir, 'docker.log')
  const psqlInput = join(projectDir, 'psql.in')
  await writeFile(dockerLog, '')
  await writeFile(psqlInput, '')

  const result = await execFileAsync(scriptPath, ['docker', ...args], {
    cwd: projectDir,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_PROJECT_DIR: projectDir,
      RSSTUBE_DOCKER_LOG: dockerLog,
      RSSTUBE_PSQL_INPUT: psqlInput,
      BACKUP_PATH: join(projectDir, 'backups'),
    },
  })

  return {
    ...result,
    dockerLog: await readFile(dockerLog, 'utf8'),
    psqlInput: await readFile(psqlInput, 'utf8'),
  }
}

async function writeGzippedBackup(projectDir, name = 'database-20260731-112505.sql.gz') {
  const backupPath = join(projectDir, name)
  await writeFile(backupPath, gzipSync(Buffer.from(DUMP)))

  return backupPath
}

const SCHEMA_RESET = 'DROP SCHEMA IF EXISTS public CASCADE;\nCREATE SCHEMA public;\n'

test('recreates the schema and replays the backup in a single transaction', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    const { psqlInput, dockerLog, stdout } = await runRestore(projectDir, [backupPath, '--yes'])

    assert.equal(psqlInput, SCHEMA_RESET + DUMP)
    assert.match(dockerLog, /--single-transaction/)
    assert.match(stdout, /Restored the docker database/)
  })
})

test('accepts a plain SQL dump and a backup directory', async () => {
  await withTempProject(async (projectDir) => {
    const backupDir = join(projectDir, 'docker-20260731-112505')
    await mkdir(backupDir, { recursive: true })
    await writeFile(join(backupDir, 'database.sql'), DUMP)

    const fromDirectory = await runRestore(projectDir, [backupDir, '--yes'])
    assert.equal(fromDirectory.psqlInput, SCHEMA_RESET + DUMP)

    const fromFile = await runRestore(projectDir, [join(backupDir, 'database.sql'), '--yes'])
    assert.equal(fromFile.psqlInput, SCHEMA_RESET + DUMP)
  })
})

test('reports the rollback and still restarts the writers when psql fails', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    await assert.rejects(
      runRestore(projectDir, [backupPath, '--yes'], { restoreFails: true }),
      (error) => {
        assert.match(error.stderr, /rolled back/)
        assert.match(error.stdout, /Started api backup again/)

        return true
      },
    )
  })
})

test('warns when the backup carries a migration the checkout does not have', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    const ahead = await runRestore(projectDir, [backupPath, '--yes'], {
      appliedMigration: '29990101000000_from_the_future',
    })
    assert.match(ahead.stderr, /the schema is ahead of the code/)

    await mkdir(join(projectDir, 'apps/api/prisma/migrations/20260301000000_init'), {
      recursive: true,
    })

    const known = await runRestore(projectDir, [backupPath, '--yes'], {
      appliedMigration: '20260301000000_init',
    })
    assert.doesNotMatch(known.stderr, /ahead of the code/)
  })
})

test('backs the database up before replacing it', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    await runRestore(projectDir, [backupPath, '--yes'])

    const backups = await readdir(join(projectDir, 'backups'))
    const safetyBackups = backups.filter((entry) => /^docker-\d{8}-\d{6}$/.test(entry))

    assert.equal(safetyBackups.length, 1)
    assert.equal(
      await readFile(join(projectDir, 'backups', safetyBackups[0], 'database.sql'), 'utf8'),
      '-- dump\n',
    )
  })
})

test('stops the writers while the database is replaced, then starts them again', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    const { dockerLog } = await runRestore(projectDir, [backupPath, '--yes'])

    const stopIndex = dockerLog.indexOf('stop api backup')
    const startIndex = dockerLog.indexOf('start api backup')
    const restoreIndex = dockerLog.indexOf('single-transaction')
    const migrateIndex = dockerLog.indexOf('exit-code-from migrate migrate')

    assert.ok(stopIndex >= 0 && startIndex >= 0)
    assert.ok(stopIndex < restoreIndex)
    assert.ok(restoreIndex < migrateIndex)
    assert.ok(migrateIndex < startIndex)
  })
})

test('stops an active migrator before restoring the database', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    const { dockerLog } = await runRestore(projectDir, [backupPath, '--yes'], {
      migrateRunning: true,
    })

    const stopIndex = dockerLog.indexOf('stop migrate')
    const restoreIndex = dockerLog.indexOf('single-transaction')
    const migrateIndex = dockerLog.indexOf('exit-code-from migrate migrate')

    assert.ok(stopIndex >= 0)
    assert.ok(stopIndex < restoreIndex)
    assert.ok(restoreIndex < migrateIndex)
  })
})

test('keeps the API stopped when migration fails after a successful restore', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    await assert.rejects(
      runRestore(projectDir, [backupPath, '--yes'], { migrationFails: true }),
      (error) => {
        assert.match(error.stderr, /database migration failed/)
        assert.match(error.stdout, /Started backup again/)
        assert.doesNotMatch(error.stdout, /Started api/)
        assert.equal(error.code, 1)

        return true
      },
    )
  })
})

test('leaves the database alone when postgres is not running', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    await assert.rejects(
      runRestore(projectDir, [backupPath, '--yes'], { postgresRunning: false }),
      (error) => {
        assert.match(error.stderr, /Postgres is not running/)
        assert.equal(error.code, 1)

        return true
      },
    )
  })
})

test('refuses a backup that does not exist', async () => {
  await withTempProject(async (projectDir) => {
    await assert.rejects(
      runRestore(projectDir, [join(projectDir, 'nope.sql.gz'), '--yes']),
      (error) => {
        assert.match(error.stderr, /No such backup/)

        return true
      },
    )
  })
})

test('refuses to run unattended without an explicit confirmation', async () => {
  await withTempProject(async (projectDir) => {
    const backupPath = await writeGzippedBackup(projectDir)

    await assert.rejects(runRestore(projectDir, [backupPath]), (error) => {
      assert.match(error.stderr, /pass --yes to confirm/)

      return true
    })
  })
})
