import { resolve } from 'node:path'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { startMigratedPostgres } from '../postgres'

export type TestDatabase = {
  container: StartedPostgreSqlContainer
  prisma: PrismaClient
  connectionString: string
  stop: () => Promise<void>
}

export async function startTestDatabase(): Promise<TestDatabase> {
  const { container, connectionString } = await startMigratedPostgres(
    resolve(import.meta.dirname, '../..'),
  )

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
