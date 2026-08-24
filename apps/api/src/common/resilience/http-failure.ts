export function getHttpErrorStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null || !('response' in error)) return null

  const response = error.response
  if (typeof response !== 'object' || response === null || !('status' in response)) return null

  return typeof response.status === 'number' ? response.status : null
}

export function isTransientHttpFailure(error: unknown): boolean {
  const status = getHttpErrorStatus(error)
  if (status === null) return true

  return status === 408 || status === 425 || status === 429 || status >= 500
}
