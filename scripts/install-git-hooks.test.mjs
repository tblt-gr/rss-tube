import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'install-git-hooks.sh')

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-git-hooks-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function initRepo(projectDir) {
  await execFileAsync('git', ['init', '--quiet', projectDir])
}

function runInstall(projectDir, env = {}) {
  return execFileAsync(scriptPath, [], {
    env: { ...process.env, CI: '', RSSTUBE_PROJECT_DIR: projectDir, ...env },
  })
}

function readHooksPath(projectDir) {
  return execFileAsync('git', ['-C', projectDir, 'config', '--get', 'core.hooksPath']).then(
    ({ stdout }) => stdout.trim(),
    () => '',
  )
}

test('points git at the tracked hooks directory using an absolute path', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)

    const { stdout } = await runInstall(projectDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(await readHooksPath(projectDir), join(projectDir, '.githooks'))
  })
})

test('is idempotent', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)

    await runInstall(projectDir)
    const { stdout } = await runInstall(projectDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(await readHooksPath(projectDir), join(projectDir, '.githooks'))
  })
})

test('upgrades a relative hooks path left by an earlier install', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)
    await execFileAsync('git', ['-C', projectDir, 'config', 'core.hooksPath', '.githooks'])

    await runInstall(projectDir)

    assert.equal(await readHooksPath(projectDir), join(projectDir, '.githooks'))
  })
})

test('never overwrites a hooks path configured by another tool', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)
    await execFileAsync('git', ['-C', projectDir, 'config', 'core.hooksPath', '.husky'])

    const { stdout, stderr } = await runInstall(projectDir)

    assert.equal(stdout, '')
    assert.match(stderr, /leaving it untouched/)
    assert.equal(await readHooksPath(projectDir), '.husky')
  })
})

test('installs from a worktree, where .git is a file', async () => {
  await withTempProject(async (projectDir) => {
    const mainDir = join(projectDir, 'main')
    const worktreeDir = join(projectDir, 'wt')

    await initRepo(mainDir)
    await execFileAsync('git', ['-C', mainDir, 'commit', '--quiet', '--allow-empty', '-m', 'init'], {
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    })
    await execFileAsync('git', ['-C', mainDir, 'worktree', 'add', '--quiet', '-b', 'wt', worktreeDir])

    const { stdout } = await runInstall(worktreeDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(await readHooksPath(worktreeDir), join(worktreeDir, '.githooks'))
  })
})

test('does nothing outside a git repository', async () => {
  await withTempProject(async (projectDir) => {
    const { stdout } = await runInstall(projectDir)

    assert.equal(stdout, '')
  })
})

test('does nothing on CI', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)

    const { stdout } = await runInstall(projectDir, { CI: 'true' })

    assert.equal(stdout, '')
    assert.equal(await readHooksPath(projectDir), '')
  })
})
