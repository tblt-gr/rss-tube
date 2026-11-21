import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'backup-loop.sh')

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-backup-loop-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function mode(path) {
  return ((await stat(path)).mode & 0o777).toString(8)
}

async function createFakePgDump(projectDir) {
  const binDir = join(projectDir, 'bin')
  await mkdir(binDir, { recursive: true })
  const pgDumpPath = join(binDir, 'pg_dump')

  await writeFile(pgDumpPath, ['#!/bin/sh', 'echo "-- dump"'].join('\n'))
  await chmod(pgDumpPath, 0o755)

  return binDir
}

async function isWritten(path) {
  try {
    return (await stat(path)).size > 0
  } catch {
    return false
  }
}

async function waitForDump(backupDir) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const dumps = (await readdir(backupDir)).filter((entry) => entry.endsWith('.sql.gz'))
    const written = await Promise.all(
      dumps.map(async (dump) => ((await isWritten(join(backupDir, dump))) ? dump : null)),
    )
    const complete = written.find((dump) => dump !== null)

    if (complete) {
      return complete
    }

    await delay(50)
  }

  throw new Error('the backup loop produced no dump')
}

test('writes gzipped dumps readable by their owner only', async () => {
  await withTempProject(async (projectDir) => {
    const backupDir = join(projectDir, 'backups')
    await mkdir(backupDir)

    const binDir = await createFakePgDump(projectDir)
    const child = spawn(scriptPath, {
      detached: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        RSSTUBE_BACKUP_DIR: backupDir,
        POSTGRES_USER: 'rsstube',
        POSTGRES_DB: 'rsstube',
      },
    })

    try {
      const dump = await waitForDump(backupDir)

      assert.equal(await mode(join(backupDir, dump)), '600')
    } finally {
      process.kill(-child.pid, 'SIGKILL')
    }
  })
})

async function writeDump(backupDir, name, ageSeconds) {
  const path = join(backupDir, name)
  const modified = new Date(Date.now() - ageSeconds * 1000)

  await writeFile(path, 'dump')
  await utimes(path, modified, modified)
}

function probeHealth(backupDir, interval) {
  return new Promise((resolveProbe) => {
    execFile(
      scriptPath,
      ['healthcheck'],
      {
        timeout: 5000,
        env: {
          ...process.env,
          RSSTUBE_BACKUP_DIR: backupDir,
          BACKUP_INTERVAL_SECONDS: String(interval),
        },
      },
      (error, stdout, stderr) =>
        resolveProbe({ code: error ? error.code : 0, output: stdout + stderr }),
    )
  })
}

async function withBackupDir(run) {
  await withTempProject(async (projectDir) => {
    const backupDir = join(projectDir, 'backups')
    await mkdir(backupDir)

    await run(backupDir)
  })
}

test('healthcheck passes while the newest dump is younger than twice the interval', async () => {
  await withBackupDir(async (backupDir) => {
    await writeDump(backupDir, 'database-20260731-112505.sql.gz', 150)

    const { code } = await probeHealth(backupDir, 100)

    assert.equal(code, 0)
  })
})

test('healthcheck fails once the newest dump is older than twice the interval', async () => {
  await withBackupDir(async (backupDir) => {
    await writeDump(backupDir, 'database-20260731-112505.sql.gz', 250)

    const { code, output } = await probeHealth(backupDir, 100)

    assert.equal(code, 1)
    assert.match(output, /Newest backup is \d+s old; the limit is 200s\./)
  })
})

test('healthcheck fails when no dump exists yet', async () => {
  await withBackupDir(async (backupDir) => {
    const { code, output } = await probeHealth(backupDir, 100)

    assert.equal(code, 1)
    assert.match(output, /No backup found/)
  })
})

test('healthcheck judges the newest dump, not the oldest', async () => {
  await withBackupDir(async (backupDir) => {
    await writeDump(backupDir, 'database-20260101-000000.sql.gz', 100000)
    await writeDump(backupDir, 'database-20260731-112505.sql.gz', 10)

    const { code } = await probeHealth(backupDir, 100)

    assert.equal(code, 0)
  })
})

test('healthcheck only reads the backup directory', async () => {
  await withBackupDir(async (backupDir) => {
    await writeDump(backupDir, 'database-20260731-112505.sql.gz', 250)

    await probeHealth(backupDir, 100)

    assert.deepEqual(await readdir(backupDir), ['database-20260731-112505.sql.gz'])
  })
})
