import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'

export type MigratedPostgres = {
  container: StartedPostgreSqlContainer
  connectionString: string
}

export async function startMigratedPostgres(apiRoot: string): Promise<MigratedPostgres> {
  const container = await new PostgreSqlContainer('postgres:18-alpine').start()
  const connectionString = container.getConnectionUri()

  try {
    execFileSync(resolve(apiRoot, 'node_modules/.bin/prisma'), ['migrate', 'deploy'], {
      cwd: apiRoot,
      env: { ...process.env, DATABASE_URL: connectionString },
      stdio: 'inherit',
    })
  } catch (error) {
    await container.stop()
    throw error
  }

  return { container, connectionString }
}
