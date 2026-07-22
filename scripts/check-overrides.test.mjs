import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { findStaleOverrides, overriddenPackageName } from './check-overrides.mjs'

function advisory(moduleName, severity, patched, versions) {
  return {
    module_name: moduleName,
    severity,
    patched_versions: patched,
    findings: versions.map((version) => ({ version })),
  }
}

test('reads a plain override key as the package name', () => {
  assert.equal(overriddenPackageName('lodash'), 'lodash')
})

test('strips the version selector of a versioned override key', () => {
  assert.equal(overriddenPackageName('brace-expansion@1'), 'brace-expansion')
})

test('keeps the scope of a scoped package name', () => {
  assert.equal(overriddenPackageName('@hono/node-server'), '@hono/node-server')
})

test('reads the target of a parent-scoped override key', () => {
  assert.equal(overriddenPackageName('workbox-build>@babel/core'), '@babel/core')
})

test('flags an override that sits below the patched version', () => {
  const stale = findStaleOverrides(
    { hono: '>=4.12.25' },
    { advisories: { 1: advisory('hono', 'moderate', '>=4.12.27', ['4.12.25']) } },
  )

  assert.deepEqual(stale, [
    { name: 'hono', severity: 'moderate', installed: '4.12.25', patched: '>=4.12.27' },
  ])
})

test('ignores an advisory on a package that is not overridden', () => {
  const stale = findStaleOverrides(
    { hono: '>=4.12.27' },
    { advisories: { 1: advisory('axios', 'high', '>=1.2.0', ['1.1.0']) } },
  )

  assert.deepEqual(stale, [])
})

test('merges several advisories on the same package, keeping the highest severity', () => {
  const stale = findStaleOverrides(
    { ws: '>=8.21.0' },
    {
      advisories: {
        1: advisory('ws', 'moderate', '>=8.22.0', ['8.21.0']),
        2: advisory('ws', 'critical', '>=8.23.0', ['8.21.0']),
      },
    },
  )

  assert.deepEqual(stale, [
    { name: 'ws', severity: 'critical', installed: '8.21.0', patched: '>=8.22.0, >=8.23.0' },
  ])
})

test('returns nothing when the audit report is empty', () => {
  assert.deepEqual(findStaleOverrides({ hono: '>=4.12.27' }, { advisories: {} }), [])
})

test('tolerates a missing overrides block and a missing advisories block', () => {
  assert.deepEqual(findStaleOverrides(undefined, {}), [])
})

test('every override in package.json resolves to a package name', async () => {
  const packageJson = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
  )

  for (const key of Object.keys(packageJson.pnpm.overrides)) {
    assert.match(
      overriddenPackageName(key),
      /^(@[\w.-]+\/)?[\w.-]+$/,
      `unreadable override: ${key}`,
    )
  }
})
