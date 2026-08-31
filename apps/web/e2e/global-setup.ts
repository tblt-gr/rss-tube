import { spawn, type ChildProcess } from 'node:child_process'
import { createConnection } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startMigratedPostgres } from '../../api/test/postgres'
import { API_PORT, API_URL, WEB_URL } from './stack'

const apiRoot = resolve(import.meta.dirname, '../../api')
const apiEntrypoint = 'dist/apps/api/src/main.js'

const HEALTH_TIMEOUT_MS = 60_000
const HEALTH_POLL_MS = 500
const PORT_PROBE_TIMEOUT_MS = 1_000
const TEARDOWN_KILL_MS = 5_000

function isPortTaken(port: number): Promise<boolean> {
  return new Promise((done) => {
    const socket = createConnection({ port, host: '127.0.0.1' })
    const settle = (taken: boolean) => {
      socket.destroy()
      done(taken)
    }
    socket.setTimeout(PORT_PROBE_TIMEOUT_MS)
    socket.once('connect', () => settle(true))
    socket.once('timeout', () => settle(false))
    socket.once('error', () => settle(false))
  })
}

async function waitForApi(): Promise<void> {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${API_URL}/health`)
      if (response.ok) return
    } catch {
      // the API is not listening yet
    }
    await sleep(HEALTH_POLL_MS)
  }
  throw new Error(`The API did not become healthy on ${API_URL} within ${HEALTH_TIMEOUT_MS}ms`)
}

// Racing this against waitForApi surfaces a bootstrap failure with its real cause instead of
// polling a dead port for the whole health timeout.
function bootFailure(api: ChildProcess): Promise<never> {
  return new Promise<never>((_, reject) => {
    api.once('error', reject)
    api.once('exit', (code, signal) => {
      reject(new Error(`The API exited before becoming healthy (code ${code}, signal ${signal})`))
    })
  })
}

function startApi(databaseUrl: string): ChildProcess {
  return spawn(process.execPath, [apiEntrypoint], {
    cwd: apiRoot,
    stdio: 'inherit',
    detached: true,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      LOG_LEVEL: 'warn',
      PORT: String(API_PORT),
      DATABASE_URL: databaseUrl,
      AUTH_ENABLED: 'true',
      JWT_SECRET: 'e2e-jwt-secret-that-is-at-least-32-characters-long',
      TOTP_ENCRYPTION_KEY: 'e2e-totp-encryption-key-at-least-32-characters',
      REFRESH_COOKIE_PATH: '/',
      CORS_ORIGIN: WEB_URL,
      GOOGLE_API_KEY: '',
    },
  })
}

// `detached` groups the API with anything it spawns, so a single signal reaps the whole tree. It
// also puts that group out of reach of a Ctrl-C aimed at the runner, which is why an interrupted
// run leaks the API and why the port probe below has to exist.
function stopApi(api: ChildProcess, signal: NodeJS.Signals): void {
  if (api.pid === undefined) return
  try {
    process.kill(-api.pid, signal)
  } catch {
    api.kill(signal)
  }
}

function waitForExit(api: ChildProcess): Promise<void> {
  if (api.exitCode !== null || api.signalCode !== null) return Promise.resolve()
  return new Promise((done) => {
    api.once('exit', () => done())
  })
}

async function shutdownApi(api: ChildProcess): Promise<void> {
  const exited = waitForExit(api)
  stopApi(api, 'SIGTERM')
  const kill = setTimeout(() => stopApi(api, 'SIGKILL'), TEARDOWN_KILL_MS)
  await exited
  clearTimeout(kill)
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  if (await isPortTaken(API_PORT)) {
    throw new Error(
      `Port ${API_PORT} is already in use. An API from an interrupted run may have outlived it: ` +
        `stop that process before running the suite again.`,
    )
  }

  const { container, connectionString } = await startMigratedPostgres(apiRoot)

  const api = startApi(connectionString)

  try {
    await Promise.race([waitForApi(), bootFailure(api)])
  } catch (error) {
    stopApi(api, 'SIGKILL')
    await container.stop()
    throw error
  }

  return async () => {
    await shutdownApi(api)
    await container.stop()
  }
}
