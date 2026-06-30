import { describe, it, expect, vi, beforeEach } from 'vitest'
import { UnauthorizedException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import type { Reflector } from '@nestjs/core'
import type { JwtService } from '@nestjs/jwt'
import type { ConfigService } from '@nestjs/config'
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard'
import { IS_PUBLIC_KEY } from '@common/decorators/public.decorator'

function createContext(): ExecutionContext {
  const request: { headers: Record<string, string>; user?: unknown } = { headers: {} }
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext
}

function createGuard(overrides: {
  isPublic?: boolean
  authEnabled?: boolean
}) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(overrides.isPublic ?? false),
  } as unknown as Reflector
  const configService = {
    get: vi.fn().mockReturnValue(overrides.authEnabled ?? true),
  } as unknown as ConfigService
  const jwtService = { verify: vi.fn() } as unknown as JwtService
  const prisma = { user: { findUnique: vi.fn() } } as never

  const guard = new JwtAuthGuard(jwtService, configService, prisma, reflector)
  return { guard, reflector, configService }
}

describe('JwtAuthGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns true without a token when the route is public', async () => {
    const { guard, reflector, configService } = createGuard({ isPublic: true })

    await expect(guard.canActivate(createContext())).resolves.toBe(true)
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, expect.any(Array))
    expect(configService.get).not.toHaveBeenCalled()
  })

  it('rejects a non-public route when no token is provided', async () => {
    const { guard } = createGuard({ isPublic: false, authEnabled: true })

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('returns true on a non-public route when auth is disabled', async () => {
    const { guard } = createGuard({ isPublic: false, authEnabled: false })

    await expect(guard.canActivate(createContext())).resolves.toBe(true)
  })
})
