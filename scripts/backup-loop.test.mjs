import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises'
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
