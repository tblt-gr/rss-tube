import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const scriptPath = resolve(dirname(fileURLToPath(import.meta.url)), 'install-git-hooks.sh')

const gitEnv = {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
}

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-git-hooks-'))

  try {
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

function git(args, env = {}) {
  return execFileAsync('git', args, { env: { ...process.env, ...gitEnv, ...env } })
}

async function initRepo(projectDir) {
  await git(['init', '--quiet', projectDir])
}

function runInstall(projectDir, env = {}) {
  return execFileAsync(scriptPath, [], {
    env: { ...process.env, ...gitEnv, CI: '', RSSTUBE_PROJECT_DIR: projectDir, ...env },
  })
}

function readHooksPath(projectDir, env = {}) {
  return git(['-C', projectDir, 'config', '--get', 'core.hooksPath'], env).then(
    ({ stdout }) => stdout.trim(),
    () => '',
  )
}

test('points git at the tracked hooks directory using a worktree-relative path', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)

    const { stdout } = await runInstall(projectDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(await readHooksPath(projectDir), '.githooks')
  })
})

test('is idempotent', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)

    await runInstall(projectDir)
    const { stdout, stderr } = await runInstall(projectDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(stderr, '')
    assert.equal(await readHooksPath(projectDir), '.githooks')
  })
})

test('rewrites an absolute hooks path left by an earlier install', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)
    await git(['-C', projectDir, 'config', 'core.hooksPath', '/gone/wt/.githooks'])

    await runInstall(projectDir)

    assert.equal(await readHooksPath(projectDir), '.githooks')
  })
})

test('never overwrites a hooks path configured by another tool', async () => {
  await withTempProject(async (projectDir) => {
    await initRepo(projectDir)
    await git(['-C', projectDir, 'config', 'core.hooksPath', '.husky'])

    const { stdout, stderr } = await runInstall(projectDir)

    assert.equal(stdout, '')
    assert.match(stderr, /leaving it untouched/)
    assert.equal(await readHooksPath(projectDir), '.husky')
  })
})

test('installs over an inherited global hooks path instead of skipping', async () => {
  await withTempProject(async (projectDir) => {
    const globalConfig = join(projectDir, 'gitconfig')

    await initRepo(projectDir)
    await writeFile(globalConfig, '[core]\n\thooksPath = /home/somebody/.config/git/hooks\n')

    const { stdout, stderr } = await runInstall(projectDir, { GIT_CONFIG_GLOBAL: globalConfig })

    assert.match(stdout, /Git hooks enabled/)
    assert.match(stderr, /Shadowing the inherited core\.hooksPath/)
    assert.equal(await readHooksPath(projectDir, { GIT_CONFIG_GLOBAL: globalConfig }), '.githooks')
  })
})

test('installs from a worktree without pointing the main checkout at it', async () => {
  await withTempProject(async (projectDir) => {
    const mainDir = join(projectDir, 'main')
    const worktreeDir = join(projectDir, 'wt')

    await initRepo(mainDir)
    await git(['-C', mainDir, 'commit', '--quiet', '--allow-empty', '-m', 'init'])
    await git(['-C', mainDir, 'worktree', 'add', '--quiet', '-b', 'wt', worktreeDir])

    const { stdout } = await runInstall(worktreeDir)

    assert.match(stdout, /Git hooks enabled/)
    assert.equal(await readHooksPath(worktreeDir), '.githooks')
    assert.equal(await readHooksPath(mainDir), '.githooks')
  })
})

test('does nothing outside a git repository', async () => {
  await withTempProject(async (projectDir) => {
    const { stdout } = await runInstall(projectDir)

    assert.equal(stdout, '')
  })
})

test('does nothing when .git points at a git directory that no longer exists', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, '.git'), 'gitdir: /gone/.git/worktrees/x\n')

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
