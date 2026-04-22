import { ApiError } from './api'

export function extractErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null
  if (!error.code) return null
  return error.code
}
