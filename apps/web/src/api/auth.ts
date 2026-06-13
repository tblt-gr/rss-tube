import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AuthStatusResponse,
  LoginBody,
  LoginResponse,
  MeResponse,
  SetupBody,
  TotpDisableBody,
  TotpRegenerateBody,
  TotpSetupResponse,
  TotpVerifyBody,
  TotpVerifyResponse,
  UpdatePasswordBody,
  UpdateUsernameBody,
} from '@shared/schemas/auth.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export async function getAuthStatus(): Promise<AuthStatusResponse> {
  return api.get<AuthStatusResponse>('/auth/status')
}

export async function setupAccount(body: SetupBody): Promise<{ ok: boolean }> {
  return api.post<{ ok: boolean }>('/auth/setup', body)
}

export async function login(body: LoginBody): Promise<LoginResponse> {
  return api.post<LoginResponse>('/auth/login', body)
}

export async function logout(): Promise<void> {
  return api.post<void>('/auth/logout', {})
}

export async function refreshToken(): Promise<LoginResponse> {
  return api.post<LoginResponse>('/auth/refresh', {})
}

export async function getMe(): Promise<MeResponse> {
  return api.get<MeResponse>('/auth/me')
}

export async function changeUsername(body: UpdateUsernameBody): Promise<MeResponse> {
  return api.patch<MeResponse>('/auth/account/username', body)
}

export async function changePassword(body: UpdatePasswordBody): Promise<void> {
  return api.patch<void>('/auth/account/password', body)
}

export function useMe(enabled = true) {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: getMe,
    enabled,
  })
}

export function useChangeUsername() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changeUsername,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() })
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
  })
}

export async function totpSetup(): Promise<TotpSetupResponse> {
  return api.post<TotpSetupResponse>('/auth/totp/setup', {})
}

export async function totpVerify(body: TotpVerifyBody): Promise<TotpVerifyResponse> {
  return api.post<TotpVerifyResponse>('/auth/totp/verify', body)
}

export async function totpDisable(body: TotpDisableBody): Promise<void> {
  return api.post<void>('/auth/totp/disable', body)
}

export async function regenerateRecoveryCodes(
  body: TotpRegenerateBody,
): Promise<TotpVerifyResponse> {
  return api.post<TotpVerifyResponse>('/auth/totp/regenerate-recovery-codes', body)
}

export function useAuthStatus() {
  return useQuery({
    queryKey: queryKeys.auth.status(),
    queryFn: getAuthStatus,
  })
}

export function useTotpSetup() {
  return useMutation({
    mutationFn: totpSetup,
  })
}

export function useTotpVerify() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: totpVerify,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.status() })
    },
  })
}

export function useTotpDisable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: totpDisable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.status() })
    },
  })
}

export function useRegenerateRecoveryCodes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: regenerateRecoveryCodes,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.status() })
    },
  })
}
