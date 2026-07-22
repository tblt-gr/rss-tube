#!/usr/bin/env node
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const SEVERITY_ORDER = ['info', 'low', 'moderate', 'high', 'critical']

export function overriddenPackageName(key) {
  const target = key.slice(key.lastIndexOf('>') + 1)
  const separator = target.lastIndexOf('@')
  return separator > 0 ? target.slice(0, separator) : target
}

export function findStaleOverrides(overrides, auditReport) {
  const overridden = new Set(Object.keys(overrides ?? {}).map(overriddenPackageName))
  const stale = new Map()

  for (const advisory of Object.values(auditReport?.advisories ?? {})) {
    if (!overridden.has(advisory.module_name)) continue

    const entry = stale.get(advisory.module_name) ?? {
      name: advisory.module_name,
      severity: 'info',
      installed: new Set(),
      patched: new Set(),
    }
    if (SEVERITY_ORDER.indexOf(advisory.severity) > SEVERITY_ORDER.indexOf(entry.severity)) {
      entry.severity = advisory.severity
    }
    for (const finding of advisory.findings ?? []) entry.installed.add(finding.version)
    entry.patched.add(advisory.patched_versions)
    stale.set(advisory.module_name, entry)
  }

  return [...stale.values()]
    .map((entry) => ({
      name: entry.name,
      severity: entry.severity,
      installed: [...entry.installed].join(', '),
      patched: [...entry.patched].join(', '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

async function runAudit() {
  const options = { maxBuffer: 32 * 1024 * 1024 }
  try {
    const { stdout } = await execFileAsync('pnpm', ['audit', '--json'], options)
    return JSON.parse(stdout)
  } catch (error) {
    if (typeof error.stdout === 'string' && error.stdout.trimStart().startsWith('{')) {
      return JSON.parse(error.stdout)
    }
    throw error
  }
}

async function main() {
  const packageJson = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
  )
  const stale = findStaleOverrides(packageJson.pnpm?.overrides, await runAudit())

  if (stale.length === 0) {
    console.log('No advisory affects an overridden package at any severity.')
    return
  }

  console.error('Stale pnpm overrides — bump these in package.json:\n')
  for (const entry of stale) {
    console.error(
      `  ${entry.name} (${entry.severity}): installed ${entry.installed}, patched in ${entry.patched}`,
    )
  }
  process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
