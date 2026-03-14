import { z } from 'zod'

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  API_TOKEN: z.string().min(32),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  GOOGLE_API_KEY: z.string().optional(),
  REFRESH_INTERVAL_MINUTES: z.coerce.number().int().min(1).default(15),
  FEED_PERIOD_DAYS: z.coerce.number().int().min(1).default(30),
})

export type Env = z.infer<typeof envSchema>

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config)
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${result.error.toString()}`)
  }
  return result.data
}
