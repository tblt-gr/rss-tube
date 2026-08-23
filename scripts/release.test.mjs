import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { test } from 'node:test'

const execFileAsync = promisify(execFile)
const sourceDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const scriptPath = join(sourceDir, 'scripts', 'release.sh')
const packageFiles = [
  'package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'packages/shared/package.json',
]

async function git(projectDir, ...args) {
  return execFileAsync('git', args, { cwd: projectDir })
}

async function withTempProject(run) {
  const projectDir = await mkdtemp(join(tmpdir(), 'rsstube-release-'))

  try {
    await mkdir(join(projectDir, 'scripts'), { recursive: true })
    await cp(scriptPath, join(projectDir, 'scripts', 'release.sh'))
    await chmod(join(projectDir, 'scripts', 'release.sh'), 0o755)

    for (const file of packageFiles) {
      await mkdir(dirname(join(projectDir, file)), { recursive: true })
      await writeFile(join(projectDir, file), '{"name":"fixture","version":"2.4.3"}\n')
    }

    await git(projectDir, 'init', '-b', 'main')
    await git(projectDir, 'config', 'user.name', 'Release Test')
    await git(projectDir, 'config', 'user.email', 'release@example.com')
    await git(projectDir, 'add', '.')
    await git(projectDir, 'commit', '-m', 'test: initialize fixture')
    await run(projectDir)
  } finally {
    await rm(projectDir, { recursive: true, force: true })
  }
}

async function runRelease(projectDir, ...args) {
  return execFileAsync(join(projectDir, 'scripts', 'release.sh'), args, { cwd: projectDir })
}

test('prepare aligns package versions and creates the established release commit', async () => {
  await withTempProject(async (projectDir) => {
    await runRelease(projectDir, 'prepare', 'v2.5.0')

    for (const file of packageFiles) {
      const pkg = JSON.parse(await readFile(join(projectDir, file), 'utf8'))
      assert.equal(pkg.version, '2.5.0')
    }

    const { stdout } = await git(projectDir, 'log', '-1', '--pretty=%s')
    assert.equal(stdout.trim(), 'chore: bump package version to v2.5.0')
    assert.equal((await git(projectDir, 'status', '--porcelain')).stdout, '')
  })
})

test('prepare rejects invalid, unchanged and older versions', async () => {
  await withTempProject(async (projectDir) => {
    await assert.rejects(runRelease(projectDir, 'prepare', '2.5'), /MAJOR\.MINOR\.PATCH/)
    await assert.rejects(runRelease(projectDir, 'prepare', '2.4.3'), /must be newer/)
    await assert.rejects(runRelease(projectDir, 'prepare', '2.4.2'), /must be newer/)
  })
})

test('prepare refuses to include existing worktree changes', async () => {
  await withTempProject(async (projectDir) => {
    await writeFile(join(projectDir, 'untracked.txt'), 'keep me\n')
    await assert.rejects(runRelease(projectDir, 'prepare', '2.5.0'), /must be clean/)
  })
})

test('tag rejects branches other than main', async () => {
  await withTempProject(async (projectDir) => {
    await git(projectDir, 'switch', '-c', 'chore/release-v2.4.3')
    await assert.rejects(runRelease(projectDir, 'tag'), /created from main/)
  })
})

test('tag creates an annotated tag for the package version', async () => {
  await withTempProject(async (projectDir) => {
    const binDir = join(projectDir, 'bin')
    const gitPath = (await execFileAsync('which', ['git'])).stdout.trim()
    const wrapperPath = join(binDir, 'git')
    await mkdir(binDir)
    await writeFile(
      wrapperPath,
      [
        '#!/usr/bin/env bash',
        'if [[ "$1" == "tag" && "$2" == "-s" ]]; then',
        '  shift 2',
        '  exec "$RSSTUBE_REAL_GIT" tag -a "$@"',
        'fi',
        'exec "$RSSTUBE_REAL_GIT" "$@"',
      ].join('\n'),
    )
    await chmod(wrapperPath, 0o755)
    await git(projectDir, 'add', 'bin/git')
    await git(projectDir, 'commit', '-m', 'test: add git signing fixture')

    await execFileAsync(join(projectDir, 'scripts', 'release.sh'), ['tag'], {
      cwd: projectDir,
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        RSSTUBE_REAL_GIT: gitPath,
      },
    })

    const { stdout } = await git(
      projectDir,
      'for-each-ref',
      'refs/tags/v2.4.3',
      '--format=%(objecttype) %(subject)',
    )
    assert.equal(stdout.trim(), 'tag rss-tube v2.4.3')
  })
})
