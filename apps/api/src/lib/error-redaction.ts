const ABSOLUTE_URL_QUERY = /(https?:\/\/[^\s"'<>]*?)\?[^\s"'<>]*/gi
const SECRET_QUERY_PARAM =
  /([?&](?:key|api_key|access_token|token|secret|signature|password)=)[^&\s"'<>]*/gi

type AxiosLikeError = {
  isAxiosError: true
  code?: string
  message?: string
  response?: { status?: number }
}

// Duck-typed instead of axios.isAxiosError so the helper still works where axios is mocked.
function isAxiosLikeError(err: unknown): err is AxiosLikeError {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { isAxiosError?: unknown }).isAxiosError === true
  )
}

export function redactSecrets(value: string): string {
  return value
    .replace(ABSOLUTE_URL_QUERY, '$1?[REDACTED]')
    .replace(SECRET_QUERY_PARAM, '$1[REDACTED]')
}

export function describeHttpError(err: unknown): string {
  if (isAxiosLikeError(err)) {
    const parts = ['AxiosError']
    if (err.code) parts.push(`code=${err.code}`)
    if (err.response?.status != null) parts.push(`status=${err.response.status}`)
    const message = typeof err.message === 'string' ? redactSecrets(err.message) : ''
    return message ? `${parts.join(' ')}: ${message}` : parts.join(' ')
  }
  if (err instanceof Error) return redactSecrets(`${err.name}: ${err.message}`)
  return redactSecrets(String(err))
}
