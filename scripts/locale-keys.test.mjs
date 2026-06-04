import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const fr = JSON.parse(
  await readFile(new URL('../apps/web/src/locales/fr.json', import.meta.url), 'utf8'),
)
const en = JSON.parse(
  await readFile(new URL('../apps/web/src/locales/en.json', import.meta.url), 'utf8'),
)

function collectScalarPaths(value, prefix = []) {
  if (value === null || typeof value !== 'object') {
    return [prefix.join('.')]
  }

  return Object.entries(value).flatMap(([key, child]) =>
    collectScalarPaths(child, [...prefix, key]),
  )
}

test('French and English locale files expose the same translation keys', () => {
  const frKeys = new Set(collectScalarPaths(fr))
  const enKeys = new Set(collectScalarPaths(en))

  assert.deepEqual([...frKeys].filter((key) => !enKeys.has(key)).sort(), [])
  assert.deepEqual([...enKeys].filter((key) => !frKeys.has(key)).sort(), [])
})
