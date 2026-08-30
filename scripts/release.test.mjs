import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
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
  const remoteDir = await mkdtemp(join(tmpdir(), 'rsstube-release-remote-'))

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
    await execFileAsync('git', ['init', '--bare', remoteDir])
    await git(projectDir, 'remote', 'add', 'origin', remoteDir)
    await git(projectDir, 'push', '--set-upstream', 'origin', 'main')
    await run({ projectDir, remoteDir })
  } finally {
    await rm(projectDir, { recursive: true, force: true })
    await rm(remoteDir, { recursive: true, force: true })
  }
}

async function runRelease(projectDir, args, options = {}) {
  return execFileAsync(join(projectDir, 'scripts', 'release.sh'), args, {
    cwd: projectDir,
    ...options,
  })
}

function runReleaseWithInput(projectDir, args, input, env) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(join(projectDir, 'scripts', 'release.sh'), args, {
      cwd: projectDir,
      env,
    })
    let stdout = ''
    let stderr = ''

    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', rejectPromise)
    child.on('close', (code) => {
      if (code === 0) {
        resolvePromise({ stdout, stderr })
      } else {
        rejectPromise(new Error(`${stdout}${stderr}`))
      }
    })
    child.stdin.end(input)
  })
}

async function createFakeCommands() {
  const binDir = await mkdtemp(join(tmpdir(), 'rsstube-release-bin-'))
  const logPath = join(binDir, 'gh.log')
  const gitPath = (await execFileAsync('which', ['git'])).stdout.trim()
  const gitWrapper = join(binDir, 'git')
  const ghWrapper = join(binDir, 'gh')

  await writeFile(
    gitWrapper,
    [
      '#!/usr/bin/env bash',
      'if [[ "$1" == "tag" && "$2" == "-s" ]]; then',
      '  shift 2',
      '  exec "$RSSTUBE_REAL_GIT" tag -a "$@"',
      'fi',
      'exec "$RSSTUBE_REAL_GIT" "$@"',
    ].join('\n'),
  )

  await writeFile(
    ghWrapper,
    [
      '#!/usr/bin/env bash',
      'printf "%s\\n" "$*" >> "$RSSTUBE_GH_LOG"',
      'case "$1 $2" in',
      '  "auth status") exit 0 ;;',
      '  "repo view") printf "%s\\n" "fixture/fixture" ;;',
      '  "api user") printf "%s\\n" "fixture" ;;',
      '  "api repos/"*) printf "%s\\t%s\\n" "completed" "success" ;;',
      '  "pr create") printf "%s\\n" "https://github.test/fixture/fixture/pull/1" ;;',
      '  "pr comment") exit 0 ;;',
      '  "pr checks") exit 0 ;;',
      '  "pr merge")',
      '    "$RSSTUBE_REAL_GIT" switch main >/dev/null',
      '    "$RSSTUBE_REAL_GIT" merge --squash chore/release-v2.5.0 >/dev/null',
      '    "$RSSTUBE_REAL_GIT" commit -m "chore: bump package version to v2.5.0" >/dev/null',
      '    "$RSSTUBE_REAL_GIT" push origin main >/dev/null',
      '    "$RSSTUBE_REAL_GIT" push origin --delete chore/release-v2.5.0 >/dev/null',
      '    ;;',
      '  "pr view")',
      '    if [[ "$*" == *"statusCheckRollup"* ]]; then printf "%s\\n" "1"; else printf "%s\\n" "MERGED"; fi',
      '    ;;',
      '  *) printf "%s\\n" "Unexpected gh command: $*" >&2; exit 1 ;;',
      'esac',
    ].join('\n'),
  )

  await chmod(gitWrapper, 0o755)
  await chmod(ghWrapper, 0o755)

  return {
    binDir,
    logPath,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      RSSTUBE_GH_LOG: logPath,
      RSSTUBE_REAL_GIT: gitPath,
    },
    async cleanup() {
      await rm(binDir, { recursive: true, force: true })
    },
  }
}

test('rejects invalid versions before making changes', async () => {
  await withTempProject(async ({ projectDir }) => {
    await assert.rejects(runRelease(projectDir, ['2.5']), /MAJOR\.MINOR\.PATCH/)
    assert.equal((await git(projectDir, 'status', '--porcelain')).stdout, '')
  })
})

test('requires a clean main worktree', async () => {
  await withTempProject(async ({ projectDir }) => {
    await writeFile(join(projectDir, 'untracked.txt'), 'keep me\n')
    await assert.rejects(runRelease(projectDir, ['2.5.0']), /must be clean/)
  })
})

test('rejects execution outside main', async () => {
  await withTempProject(async ({ projectDir }) => {
    await git(projectDir, 'switch', '-c', 'chore/manual-release')
    await assert.rejects(runRelease(projectDir, ['2.5.0']), /started from main/)
  })
})

test('rejects a local main commit that is not on origin/main', async () => {
  await withTempProject(async ({ projectDir }) => {
    const fakeCommands = await createFakeCommands()

    try {
      await writeFile(join(projectDir, 'local-only.txt'), 'not pushed\n')
      await git(projectDir, 'add', 'local-only.txt')
      await git(projectDir, 'commit', '-m', 'test: create local-only commit')
      await assert.rejects(
        runRelease(projectDir, ['2.5.0'], { env: fakeCommands.env }),
        /exactly match origin\/main/,
      )
    } finally {
      await fakeCommands.cleanup()
    }
  })
})

test('runs the branch, pull request, merge, CI and signed tag workflow', async () => {
  await withTempProject(async ({ projectDir, remoteDir }) => {
    const fakeCommands = await createFakeCommands()

    try {
      await runReleaseWithInput(projectDir, ['v2.5.0'], 'yes\n', fakeCommands.env)

      for (const file of packageFiles) {
        const pkg = JSON.parse(await readFile(join(projectDir, file), 'utf8'))
        assert.equal(pkg.version, '2.5.0')
      }

      const { stdout: subject } = await git(projectDir, 'log', '-1', '--pretty=%s')
      assert.equal(subject.trim(), 'chore: bump package version to v2.5.0')
      assert.equal((await git(projectDir, 'branch', '--show-current')).stdout.trim(), 'main')
      assert.equal((await git(projectDir, 'status', '--porcelain')).stdout, '')
      assert.equal((await git(projectDir, 'cat-file', '-t', 'v2.5.0')).stdout.trim(), 'tag')

      const { stdout: remoteTags } = await execFileAsync('git', [
        '--git-dir',
        remoteDir,
        'show-ref',
        '--tags',
      ])
      assert.match(remoteTags, /refs\/tags\/v2\.5\.0/)

      const ghLog = await readFile(fakeCommands.logPath, 'utf8')
      assert.match(ghLog, /pr create/)
      assert.match(ghLog, /pr comment/)
      assert.match(ghLog, /pr checks/)
      assert.match(
        ghLog,
        /pr merge .* --squash --delete-branch --auto --match-head-commit [0-9a-f]+/,
      )
      assert.match(ghLog, /check-runs/)
    } finally {
      await fakeCommands.cleanup()
    }
  })
})

test('resumes at the tag step when the package version is already merged', async () => {
  await withTempProject(async ({ projectDir, remoteDir }) => {
    const fakeCommands = await createFakeCommands()

    try {
      const { stdout } = await runReleaseWithInput(projectDir, ['2.4.3'], 'y\n', fakeCommands.env)

      assert.match(stdout, /resuming from the tag step/)
      const ghLog = await readFile(fakeCommands.logPath, 'utf8')
      assert.doesNotMatch(ghLog, /pr create/)

      const { stdout: remoteTags } = await execFileAsync('git', [
        '--git-dir',
        remoteDir,
        'show-ref',
        '--tags',
      ])
      assert.match(remoteTags, /refs\/tags\/v2\.4\.3/)
    } finally {
      await fakeCommands.cleanup()
    }
  })
})
