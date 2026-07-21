import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'backup.sh')

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-backup-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function mode(path) {
  return ((await stat(path)).mode & 0o777).toString(8)
}

async function onlyBackupDir(backupRoot) {
  const dirs = (await readdir(backupRoot)).filter((entry) => /^dev-\d{8}-\d{6}$/.test(entry))

  assert.equal(dirs.length, 1)

  return dirs[0]
}

async function createFakeDocker(projectDir, { postgresRunning }) {
  const binDir = join(projectDir, 'bin')
  await mkdir(binDir, { recursive: true })
  const dockerPath = join(binDir, 'docker')

  const script = postgresRunning
    ? [
        '#!/bin/sh',
        'case "$*" in',
        '  *"ps --status running"*) echo "deadbeef" ;;',
        '  *exec*) echo "-- dump" ;;',
        'esac',
      ]
    : ['#!/bin/sh', 'exit 0']

  await writeFile(dockerPath, script.join('\n'))
  await chmod(dockerPath, 0o755)

  return binDir
}

async function runBackup(projectDir, { postgresRunning = false } = {}) {
  const binDir = await createFakeDocker(projectDir, { postgresRunning })

  return execFileAsync(scriptPath, ['dev'], {
    cwd: projectDir,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_PROJECT_DIR: projectDir,
      BACKUP_PATH: join(projectDir, 'backups'),
    },
  })
}

test('copies the env file into a backup readable by its owner only', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev'), 'JWT_SECRET=supersecret\n', { mode: 0o600 })

    await runBackup(projectDir)

    const backupRoot = join(projectDir, 'backups')
    const backupDir = await onlyBackupDir(backupRoot)

    assert.equal(await mode(join(backupRoot, backupDir)), '700')
    assert.equal(await mode(join(backupRoot, backupDir, '.env.dev')), '600')
  })
})

test('writes the database dump readable by its owner only', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.env.dev'), 'JWT_SECRET=supersecret\n', { mode: 0o600 })

    await runBackup(projectDir, { postgresRunning: true })

    const backupRoot = join(projectDir, 'backups')
    const backupDir = await onlyBackupDir(backupRoot)
    const dump = join(backupRoot, backupDir, 'database.sql')

    assert.equal(await readFile(dump, 'utf8'), '-- dump\n')
    assert.equal(await mode(dump), '600')
  })
})
