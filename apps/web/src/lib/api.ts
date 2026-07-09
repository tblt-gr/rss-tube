const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type TokenProvider = {
  getToken: () => string | null
  refreshToken: () => Promise<string | null>
}

let tokenProvider: TokenProvider | null = null

export function setTokenProvider(provider: TokenProvider) {
  tokenProvider = provider
}

async function request<T>(path: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = tokenProvider?.getToken() ?? null

  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (response.status === 401 && !retried && tokenProvider && !path.startsWith('/auth/')) {
    const newToken = await tokenProvider.refreshToken()
    if (newToken) {
      return request<T>(path, options, true)
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }))
    const rawMessage = body.message
    const code =
      typeof rawMessage === 'object' && rawMessage !== null ? (rawMessage.code ?? null) : null
    const message = typeof rawMessage === 'string' ? rawMessage : `HTTP ${response.status}`
    throw new ApiError(message, response.status, code)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'DELETE',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  postRaw: async (path: string, body: unknown): Promise<Response> => {
    const send = (token: string | null) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`
      return fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        credentials: 'include',
      })
    }

    const response = await send(tokenProvider?.getToken() ?? null)

    if (response.status === 401 && tokenProvider) {
      const newToken = await tokenProvider.refreshToken()
      if (newToken) return send(newToken)
    }

    return response
  },
}
