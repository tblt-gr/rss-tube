import { z } from 'zod'

export const SetupBodySchema = z.object({
  username: z.string().min(1).max(100),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password must be at most 72 bytes')
    .describe('At least 8 characters and at most 72 UTF-8 bytes'),
})

export type SetupBody = z.infer<typeof SetupBodySchema>

export const LoginBodySchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(1024),
  otp: z
    .string()
    .regex(/^(\d{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$/)
    .optional(),
})

export type LoginBody = z.infer<typeof LoginBodySchema>

export const AuthStatusResponseSchema = z.object({
  setupRequired: z.boolean(),
  authEnabled: z.boolean(),
})

export type AuthStatusResponse = z.infer<typeof AuthStatusResponseSchema>

export const SetupResponseSchema = z.object({
  ok: z.boolean(),
})

export type SetupResponse = z.infer<typeof SetupResponseSchema>

export const LoginResponseSchema = z.object({
  accessToken: z.string(),
  recoveryUsed: z.boolean().optional(),
})

export type LoginResponse = z.infer<typeof LoginResponseSchema>

export const MeResponseSchema = z.object({
  username: z.string(),
  totpEnabled: z.boolean(),
})

export type MeResponse = z.infer<typeof MeResponseSchema>

export const UpdateUsernameBodySchema = z.object({
  username: z.string().min(1).max(100),
  currentPassword: z.string().min(1),
})

export type UpdateUsernameBody = z.infer<typeof UpdateUsernameBodySchema>

export const UpdatePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password must be at most 72 bytes')
      .describe('At least 8 characters and at most 72 UTF-8 bytes'),
    confirmPassword: z.string().min(1).describe('Must match newPassword'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type UpdatePasswordBody = z.infer<typeof UpdatePasswordBodySchema>

export const TotpSetupResponseSchema = z.object({
  otpAuthUri: z.string(),
  secret: z.string(),
})

export type TotpSetupResponse = z.infer<typeof TotpSetupResponseSchema>

export const TotpVerifyBodySchema = z.object({
  otp: z.string().regex(/^\d{6}$/),
})

export type TotpVerifyBody = z.infer<typeof TotpVerifyBodySchema>

export const TotpVerifyResponseSchema = z.object({
  recoveryCodes: z.array(z.string()),
})

export type TotpVerifyResponse = z.infer<typeof TotpVerifyResponseSchema>

export const TotpDisableBodySchema = z.object({
  currentPassword: z.string().min(1),
})

export type TotpDisableBody = z.infer<typeof TotpDisableBodySchema>

export const TotpRegenerateBodySchema = z.object({
  currentPassword: z.string().min(1),
})

export type TotpRegenerateBody = z.infer<typeof TotpRegenerateBodySchema>
