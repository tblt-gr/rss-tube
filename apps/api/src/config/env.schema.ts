import { z } from 'zod'

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().url(),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    GOOGLE_API_KEY: z.string().optional(),
    RSS_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(1),
    CHANNEL_METADATA_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(1),
    CHANNEL_METADATA_DELAY_MS: z.coerce.number().int().min(0).default(1000),
    AUTH_ENABLED: z
      .string()
      .transform((v) => v !== 'false' && v !== '0')
      .prefault('true'),
    ALLOW_INSECURE_NO_AUTH: z
      .string()
      .transform((v) => v === 'true' || v === '1')
      .prefault('false'),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRY: z
      .string()
      .regex(/^\d+[dhm]$/, 'JWT_EXPIRY must match <number>[d|h|m] (e.g. 15m)')
      .default('15m'),
    JWT_REFRESH_EXPIRY: z
      .string()
      .regex(/^\d+[dhm]$/, 'JWT_REFRESH_EXPIRY must match <number>[d|h|m] (e.g. 30d)')
      .default('30d'),
    TRUST_PROXY: z
      .string()
      .transform((v) => v === 'true' || v === '1')
      .prefault('false'),
    REFRESH_COOKIE_PATH: z.string().default('/'),
    TOTP_ENCRYPTION_KEY: z.string().optional(),
    TOTP_RESET: z
      .string()
      .transform((v) => v === 'true' || v === '1')
      .prefault('false'),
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
      if (!data.TOTP_ENCRYPTION_KEY || data.TOTP_ENCRYPTION_KEY.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'TOTP_ENCRYPTION_KEY must be at least 32 characters when AUTH_ENABLED=true',
          path: ['TOTP_ENCRYPTION_KEY'],
        })
      }
    }

    if (!data.AUTH_ENABLED && data.NODE_ENV === 'production' && !data.ALLOW_INSECURE_NO_AUTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Refusing to start: AUTH_ENABLED=false in production. Bind to 127.0.0.1 only and set ALLOW_INSECURE_NO_AUTH=true to acknowledge.',
        path: ['AUTH_ENABLED'],
      })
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
