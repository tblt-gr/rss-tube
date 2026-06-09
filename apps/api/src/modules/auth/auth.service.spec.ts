import { createHash } from 'crypto'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ForbiddenException, UnauthorizedException } from '@nestjs/common'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

vi.mock('bcryptjs', () => ({
  hash: vi.fn((value: string) => Promise.resolve(`hashed:${value}`)),
  compare: vi.fn((plain: string, hashed: string) => Promise.resolve(hashed === `hashed:${plain}`)),
}))

vi.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {
    sign = vi.fn().mockReturnValue('mock.jwt.token')
    verify = vi.fn().mockReturnValue({ sub: 1, username: 'admin', jti: 'test-jti' })
  },
}))

import { AuthService } from './auth.service.js'

function createMockPrisma() {
  return {
    user: {
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    refreshToken: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  }
}

function createMockJwtService() {
  return {
    sign: vi.fn().mockReturnValue('mock.jwt.token'),
    verify: vi.fn().mockReturnValue({ sub: 1, username: 'admin', jti: 'test-jti' }),
  }
}

function createMockConfigService(overrides: Record<string, unknown> = {}) {
  const config: Record<string, unknown> = {
    AUTH_ENABLED: true,
    JWT_SECRET: 'test-secret-at-least-32-chars-long-here',
    JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-chars',
    JWT_EXPIRY: '15m',
    JWT_REFRESH_EXPIRY: '30d',
    ...overrides,
  }
  return { get: vi.fn((key: string) => config[key]) }
}

describe('AuthService', () => {
  let service: AuthService
  let prisma: ReturnType<typeof createMockPrisma>
  let jwtService: ReturnType<typeof createMockJwtService>
  let configService: ReturnType<typeof createMockConfigService>

  beforeEach(() => {
    prisma = createMockPrisma()
    jwtService = createMockJwtService()
    configService = createMockConfigService()
    service = new AuthService(prisma as never, jwtService as never, configService as never)
  })

  describe('getStatus', () => {
    it('returns setupRequired: true when no user exists', async () => {
      prisma.user.count.mockResolvedValue(0)
      const status = await service.getStatus()
      expect(status.setupRequired).toBe(true)
      expect(status.authEnabled).toBe(true)
    })

    it('returns setupRequired: false when user exists', async () => {
      prisma.user.count.mockResolvedValue(1)
      const status = await service.getStatus()
      expect(status.setupRequired).toBe(false)
    })

    it('returns authEnabled: false when AUTH_ENABLED=false', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)
      prisma.user.count.mockResolvedValue(0)
      const status = await service.getStatus()
      expect(status.authEnabled).toBe(false)
    })
  })

  describe('setup', () => {
    it('creates the user when no account exists', async () => {
      prisma.user.count.mockResolvedValue(0)
      prisma.user.create.mockResolvedValue({ id: 1, username: 'admin', passwordHash: 'hashed:pass' })

      await service.setup('admin', 'password123')

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ username: 'admin' }),
        }),
      )
    })

    it('throws ForbiddenException when account already exists', async () => {
      prisma.user.count.mockResolvedValue(1)

      await expect(service.setup('admin', 'password123')).rejects.toThrow(ForbiddenException)
    })
  })

  describe('login', () => {
    it('returns access and refresh tokens on valid credentials', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })
      prisma.refreshToken.create.mockResolvedValue({})

      const result = await service.login('admin', 'correctpassword')

      expect(result.accessToken).toBe('mock.jwt.token')
      expect(result.refreshToken).toBeDefined()
      expect(result.refreshToken.length).toBeGreaterThan(0)
    })

    it('throws UnauthorizedException on wrong password', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })

      await expect(service.login('admin', 'wrongpassword')).rejects.toThrow(UnauthorizedException)
    })

    it('throws UnauthorizedException on wrong username', async () => {
      prisma.user.findFirst.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })

      await expect(service.login('wronguser', 'correctpassword')).rejects.toThrow(
        UnauthorizedException,
      )
    })

    it('throws UnauthorizedException when no user exists (timing-safe)', async () => {
      prisma.user.findFirst.mockResolvedValue(null)

      await expect(service.login('admin', 'anything')).rejects.toThrow(UnauthorizedException)
    })
  })

  describe('logout', () => {
    it('revokes matched refresh token via updateMany', async () => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 })

      await service.logout('mytoken')

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { tokenHash: sha256('mytoken'), revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      })
    })

    it('does nothing when refresh token not found (updateMany count 0)', async () => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 })

      await service.logout('unknowntoken')

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tokenHash: sha256('unknowntoken'), revokedAt: null } }),
      )
    })
  })

  describe('getMe', () => {
    it('returns username for existing user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, username: 'admin' })

      const result = await service.getMe(1)

      expect(result.username).toBe('admin')
    })

    it('throws UnauthorizedException if user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(service.getMe(999)).rejects.toThrow(UnauthorizedException)
    })
  })
})
