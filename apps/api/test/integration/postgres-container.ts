import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'

export type TestDatabase = {
  container: StartedPostgreSqlContainer
  prisma: PrismaClient
  connectionString: string
  stop: () => Promise<void>
}

const apiRoot = resolve(import.meta.dirname, '../..')
const prismaBin = resolve(apiRoot, 'node_modules/.bin/prisma')

export async function startTestDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer('postgres:16-alpine').start()
  const connectionString = container.getConnectionUri()

  execFileSync(prismaBin, ['migrate', 'deploy'], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: 'inherit',
  })

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
  await prisma.$connect()

  return {
    container,
    prisma,
    connectionString,
    stop: async () => {
      await prisma.$disconnect()
      await container.stop()
    },
  }
}
