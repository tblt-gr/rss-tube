import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const hookPath = resolve(dirname(fileURLToPath(import.meta.url)), '../.githooks/pre-push')
const zeroSha = '0'.repeat(40)

const originArgs = ['origin', 'git@github.com:tblt-gr/rss-tube.git']

function runHook(input, env = {}, args = originArgs) {
  return new Promise((resolvePromise) => {
    const child = execFile(
      hookPath,
      args,
      { env: { ...process.env, RSSTUBE_ALLOW_DIRECT_PUSH: '', ...env } },
      (error, stdout, stderr) => {
        resolvePromise({ code: error ? error.code : 0, stdout, stderr })
      },
    )

    child.stdin.on('error', () => {})
    child.stdin.end(input)
  })
}

function pushLine(remoteRef, localSha = 'abc123') {
  return `refs/heads/local ${localSha} ${remoteRef} def456\n`
}

test('blocks a direct push to dev', async () => {
  const { code, stderr } = await runHook(pushLine('refs/heads/dev'))

  assert.equal(code, 1)
  assert.match(stderr, /Direct push to 'dev' is blocked/)
})

test('blocks a direct push to main', async () => {
  const { code, stderr } = await runHook(pushLine('refs/heads/main'))

  assert.equal(code, 1)
  assert.match(stderr, /Direct push to 'main' is blocked/)
})

test('blocks the deletion of a protected branch', async () => {
  const { code } = await runHook(pushLine('refs/heads/dev', zeroSha))

  assert.equal(code, 1)
})

test('blocks a push batch containing a protected branch', async () => {
  const { code } = await runHook(pushLine('refs/heads/feat/x') + pushLine('refs/heads/main'))

  assert.equal(code, 1)
})

test('allows a push to a feature branch', async () => {
  const { code, stderr } = await runHook(pushLine('refs/heads/feat/branch-protection'))

  assert.equal(code, 0)
  assert.equal(stderr, '')
})

test('allows a branch whose name merely starts with a protected name', async () => {
  const { code } = await runHook(pushLine('refs/heads/maintenance') + pushLine('refs/heads/dev/x'))

  assert.equal(code, 0)
})

test('allows tag pushes', async () => {
  const { code } = await runHook(pushLine('refs/tags/v2.3.0'))

  assert.equal(code, 0)
})

test('allows an empty push batch', async () => {
  const { code } = await runHook('')

  assert.equal(code, 0)
})

test('allows the release fast-forward to main when the bypass is set', async () => {
  const { code } = await runHook(pushLine('refs/heads/main'), { RSSTUBE_ALLOW_DIRECT_PUSH: '1' })

  assert.equal(code, 0)
})

test('keeps dev blocked even when the bypass is set', async () => {
  const { code, stderr } = await runHook(pushLine('refs/heads/dev'), {
    RSSTUBE_ALLOW_DIRECT_PUSH: '1',
  })

  assert.equal(code, 1)
  assert.match(stderr, /Direct push to 'dev' is blocked/)
})

test('leaves a remote that is not the project repository alone', async () => {
  const { code } = await runHook(pushLine('refs/heads/main'), {}, [
    'fork',
    'git@github.com:somebody/rss-tube.git',
  ])

  assert.equal(code, 0)
})

test('blocks the project repository even under another remote name', async () => {
  const { code, stderr } = await runHook(pushLine('refs/heads/dev'), {}, [
    'upstream',
    'https://github.com/tblt-gr/rss-tube',
  ])

  assert.equal(code, 1)
  assert.match(stderr, /Direct push to 'dev' is blocked/)
})

test('enforces when git passes no remote information', async () => {
  const { code } = await runHook(pushLine('refs/heads/dev'), {}, [])

  assert.equal(code, 1)
})

test('reads the whole batch before refusing, so git never writes to a closed pipe', async () => {
  const { code, stderr } = await runHook(
    pushLine('refs/heads/dev') + pushLine('refs/heads/feat/x').repeat(2000),
  )

  assert.equal(code, 1)
  assert.match(stderr, /Direct push to 'dev' is blocked/)
})
