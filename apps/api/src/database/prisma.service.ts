import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const CONNECTION_ATTEMPTS = 5
const INITIAL_BACKOFF_MS = 250
const CONNECTION_TIMEOUT_MS = 5_000

const sleep = (delayMs: number) => new Promise((resolve) => setTimeout(resolve, delayMs))

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name)

  constructor() {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is not set')
    super({
      adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS }),
    })
  }

  async onModuleInit(): Promise<void> {
    for (let attempt = 1; attempt <= CONNECTION_ATTEMPTS; attempt += 1) {
      try {
        await this.$connect()
        await this.$queryRaw`SELECT 1`
        return
      } catch (error) {
        await this.$disconnect().catch(() => undefined)

        if (attempt === CONNECTION_ATTEMPTS) {
          this.logger.error(`Database connection failed after ${CONNECTION_ATTEMPTS} attempts`)
          throw error
        }

        const delayMs = INITIAL_BACKOFF_MS * 2 ** (attempt - 1)
        this.logger.warn(
          `Database connection attempt ${attempt}/${CONNECTION_ATTEMPTS} failed; retrying in ${delayMs}ms`,
        )
        await sleep(delayMs)
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}
