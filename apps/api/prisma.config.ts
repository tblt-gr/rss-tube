import { config } from 'dotenv'
import { resolve } from 'node:path'
import { defineConfig } from 'prisma/config'
import { PrismaPg } from '@prisma/adapter-pg'

config({ path: resolve(__dirname, '../../.env') })
config()

export default defineConfig({
  datasource: {
    url: process.env.DATABASE_URL,
    adapter: () => {
      const connectionString = process.env.DATABASE_URL
      if (!connectionString) throw new Error('DATABASE_URL is not set')
      return new PrismaPg({ connectionString })
    },
  },
})
