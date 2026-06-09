import type {
  AuthStatusResponse,
  LoginBody,
  LoginResponse,
  MeResponse,
  SetupBody,
} from '@shared/schemas/auth.schema'
import { api } from '@/lib/api'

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
