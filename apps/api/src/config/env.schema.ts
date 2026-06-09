import { z } from 'zod'

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().url(),
    API_TOKEN: z.string().min(32).optional(),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    GOOGLE_API_KEY: z.string().optional(),
    RSS_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(1),
    AUTH_ENABLED: z
      .string()
      .transform((v) => v !== 'false' && v !== '0')
      .default('true'),
    JWT_SECRET: z.string().optional(),
    JWT_REFRESH_SECRET: z.string().optional(),
    JWT_EXPIRY: z.string().default('15m'),
    JWT_REFRESH_EXPIRY: z.string().default('30d'),
  })
  .superRefine((data, ctx) => {
    if (data.AUTH_ENABLED) {
      if (!data.JWT_SECRET || data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'JWT_SECRET must be at least 32 characters when AUTH_ENABLED=true',
          path: ['JWT_SECRET'],
        })
      }
      if (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'JWT_REFRESH_SECRET must be at least 32 characters when AUTH_ENABLED=true',
          path: ['JWT_REFRESH_SECRET'],
        })
      }
    }
  })

export type Env = z.infer<typeof envSchema>

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config)
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${result.error.toString()}`)
  }
  return result.data
}
