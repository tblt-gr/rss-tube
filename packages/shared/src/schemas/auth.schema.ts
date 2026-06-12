import { z } from 'zod'

export const SetupBodySchema = z.object({
  username: z.string().min(1).max(100),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine(
      (v) => new TextEncoder().encode(v).length <= 72,
      'Password must be at most 72 bytes',
    ),
})

export type SetupBody = z.infer<typeof SetupBodySchema>

export const LoginBodySchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
})

export type LoginBody = z.infer<typeof LoginBodySchema>

export const AuthStatusResponseSchema = z.object({
  setupRequired: z.boolean(),
  authEnabled: z.boolean(),
})

export type AuthStatusResponse = z.infer<typeof AuthStatusResponseSchema>

export const LoginResponseSchema = z.object({
  accessToken: z.string(),
})

export type LoginResponse = z.infer<typeof LoginResponseSchema>

export const MeResponseSchema = z.object({
  username: z.string(),
})

export type MeResponse = z.infer<typeof MeResponseSchema>
