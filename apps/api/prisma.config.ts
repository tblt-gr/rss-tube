import { config } from 'dotenv'
import { resolve } from 'node:path'
import { defineConfig } from 'prisma/config'
import { PrismaPg } from '@prisma/adapter-pg'

const envFiles = [
  resolve(__dirname, '../../.env.dev'),
  resolve(process.cwd(), '.env.dev'),
  resolve(__dirname, '../../.env'),
  resolve(process.cwd(), '.env'),
]

for (const path of envFiles) {
  config({ path })
}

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
