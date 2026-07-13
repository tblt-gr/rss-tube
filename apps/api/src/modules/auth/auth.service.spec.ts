import { createHash } from 'crypto'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

vi.mock('bcryptjs', () => ({
  hash: vi.fn((value: string) => Promise.resolve(`hashed:${value}`)),
  hashSync: vi.fn((value: string) => `hashed:${value}`),
  compare: vi.fn((plain: string, hashed: string) => Promise.resolve(hashed === `hashed:${plain}`)),
}))

vi.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {
    sign = vi.fn().mockReturnValue('mock.jwt.token')
    verify = vi.fn().mockReturnValue({ sub: 1, username: 'admin', jti: 'test-jti' })
  },
}))

const totpMock = vi.hoisted(() => ({
  generateTotpSecret: vi.fn(() => 'GENERATEDSECRET'),
  buildOtpauthUri: vi.fn(
    (label: string, secret: string) => `otpauth://totp/rss-tube:${label}?secret=${secret}`,
  ),
  verifyTotp: vi.fn(() => 0 as number | null),
}))

vi.mock('@modules/auth/totp', () => ({
  TOTP_STEP_SIZE: 30,
  generateTotpSecret: totpMock.generateTotpSecret,
  buildOtpauthUri: totpMock.buildOtpauthUri,
  verifyTotp: totpMock.verifyTotp,
}))

vi.mock('@modules/auth/totp-crypto', () => ({
  encrypt: vi.fn((value: string) => `enc:${value}`),
  decrypt: vi.fn((value: string) => value.replace(/^enc:/, '')),
}))

import { AuthService } from '@modules/auth/auth.service'

function createMockPrisma() {
  return {
    user: {
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    refreshToken: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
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
    JWT_EXPIRY: '15m',
    JWT_REFRESH_EXPIRY: '30d',
    TOTP_ENCRYPTION_KEY: 'totp-encryption-key-at-least-32-characters',
    TOTP_RESET: false,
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
    totpMock.generateTotpSecret.mockReturnValue('GENERATEDSECRET')
    totpMock.verifyTotp.mockReturnValue(0)
  })

  describe('getStatus', () => {
    it('returns setupRequired: true when no user exists', async () => {
      prisma.user.findFirst.mockResolvedValue(null)
      const status = await service.getStatus()
      expect(status.setupRequired).toBe(true)
      expect(status.authEnabled).toBe(true)
    })

    it('returns setupRequired: false when user exists', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 1 })
      const status = await service.getStatus()
      expect(status.setupRequired).toBe(false)
    })

    it('returns authEnabled: false when AUTH_ENABLED=false', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)
      prisma.user.findFirst.mockResolvedValue(null)
      const status = await service.getStatus()
      expect(status.authEnabled).toBe(false)
    })
  })

  describe('setup', () => {
    it('creates the user when no account exists', async () => {
      prisma.user.count.mockResolvedValue(0)
      prisma.user.create.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:pass',
      })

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

    it('throws ForbiddenException when auth is disabled', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)

      await expect(service.setup('admin', 'password123')).rejects.toThrow(ForbiddenException)
      expect(prisma.user.count).not.toHaveBeenCalled()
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

    it('throws ForbiddenException when auth is disabled', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)

      await expect(service.login('admin', 'pass')).rejects.toThrow(ForbiddenException)
      expect(prisma.user.findFirst).not.toHaveBeenCalled()
    })

    it('logs a warning on failed login attempt', async () => {
      const warnSpy = vi.spyOn(service['logger'], 'warn')
      prisma.user.findFirst.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
        tokenVersion: 0,
      })

      await expect(service.login('admin', 'wrongpassword')).rejects.toThrow(UnauthorizedException)
      expect(warnSpy).toHaveBeenCalled()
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

    it('throws ForbiddenException when auth is disabled', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)

      await expect(service.logout('mytoken')).rejects.toThrow(ForbiddenException)
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('refresh', () => {
    it('throws ForbiddenException when auth is disabled', async () => {
      configService = createMockConfigService({ AUTH_ENABLED: false })
      service = new AuthService(prisma as never, jwtService as never, configService as never)

      await expect(service.refresh('mytoken')).rejects.toThrow(ForbiddenException)
      expect(prisma.refreshToken.findUnique).not.toHaveBeenCalled()
    })
  })

  describe('getMe', () => {
    it('returns username and totpEnabled for existing user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, username: 'admin', totpEnabled: true })

      const result = await service.getMe(1)

      expect(result.username).toBe('admin')
      expect(result.totpEnabled).toBe(true)
    })

    it('throws UnauthorizedException if user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(service.getMe(999)).rejects.toThrow(UnauthorizedException)
    })
  })

  describe('changeUsername', () => {
    it('updates the username when the current password is correct', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
        totpEnabled: false,
      })
      prisma.user.update.mockResolvedValue({ id: 1, username: 'newname' })

      const result = await service.changeUsername(1, 'newname', 'correctpassword')

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { username: 'newname' },
      })
      expect(result.username).toBe('newname')
      expect(result.totpEnabled).toBe(false)
    })

    it('throws UnauthorizedException when the current password is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })

      await expect(service.changeUsername(1, 'newname', 'wrongpassword')).rejects.toThrow(
        UnauthorizedException,
      )
      expect(prisma.user.update).not.toHaveBeenCalled()
    })

    it('throws UnauthorizedException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(service.changeUsername(999, 'newname', 'anything')).rejects.toThrow(
        UnauthorizedException,
      )
      expect(prisma.user.update).not.toHaveBeenCalled()
    })
  })

  describe('changePassword', () => {
    it('rehashes the password, bumps the token version and revokes all sessions', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })
      prisma.user.update.mockResolvedValue({})
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 2 })

      await service.changePassword(1, 'correctpassword', 'newpassword')

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { passwordHash: 'hashed:newpassword', tokenVersion: { increment: 1 } },
      })
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 1, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      })
    })

    it('throws UnauthorizedException when the current password is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        username: 'admin',
        passwordHash: 'hashed:correctpassword',
      })

      await expect(service.changePassword(1, 'wrongpassword', 'newpassword')).rejects.toThrow(
        UnauthorizedException,
      )
      expect(prisma.user.update).not.toHaveBeenCalled()
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled()
    })

    it('throws UnauthorizedException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null)

      await expect(service.changePassword(999, 'anything', 'newpassword')).rejects.toThrow(
        UnauthorizedException,
      )
      expect(prisma.user.update).not.toHaveBeenCalled()
    })
  })

  describe('login with TOTP', () => {
    const enabledUser = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed:correctpassword',
      tokenVersion: 0,
      totpEnabled: true,
      totpSecret: 'enc:GENERATEDSECRET',
      totpRecoveryCodes: ['hashed:AAAA-BBBB', 'hashed:CCCC-DDDD'],
      totpLastUsedStep: null as number | null,
    }

    it('throws OTP_REQUIRED when TOTP is enabled and no otp is provided', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      await expect(service.login('admin', 'correctpassword')).rejects.toMatchObject({
        response: { code: 'OTP_REQUIRED' },
      })
    })

    it('logs in with a valid TOTP code and persists the used step', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      prisma.refreshToken.create.mockResolvedValue({})
      prisma.user.updateMany.mockResolvedValue({ count: 1 })
      totpMock.verifyTotp.mockReturnValue(0)

      const result = await service.login('admin', 'correctpassword', '123456')

      expect(result.accessToken).toBe('mock.jwt.token')
      expect(prisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ totpLastUsedStep: expect.any(Number) }) }),
      )
    })

    it('rejects a replayed TOTP step', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      prisma.user.updateMany.mockResolvedValue({ count: 0 })
      totpMock.verifyTotp.mockReturnValue(0)

      await expect(service.login('admin', 'correctpassword', '123456')).rejects.toMatchObject({
        response: { code: 'OTP_INVALID' },
      })
    })

    it('rejects an invalid TOTP code', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      totpMock.verifyTotp.mockReturnValue(null)

      await expect(service.login('admin', 'correctpassword', '000000')).rejects.toMatchObject({
        response: { code: 'OTP_INVALID' },
      })
    })

    it('logs in with a recovery code, consuming only that code and keeping TOTP enabled', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      prisma.refreshToken.create.mockResolvedValue({})
      prisma.user.updateMany.mockResolvedValue({ count: 1 })

      const result = await service.login('admin', 'correctpassword', 'AAAA-BBBB')

      expect(result.recoveryUsed).toBe(true)
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 1, totpRecoveryCodes: { equals: enabledUser.totpRecoveryCodes } },
        data: { totpRecoveryCodes: ['hashed:CCCC-DDDD'] },
      })
    })

    it('rejects a recovery code already consumed concurrently', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })
      prisma.user.updateMany.mockResolvedValue({ count: 0 })

      await expect(service.login('admin', 'correctpassword', 'AAAA-BBBB')).rejects.toMatchObject({
        response: { code: 'OTP_INVALID' },
      })
    })

    it('rejects an unknown recovery code', async () => {
      prisma.user.findFirst.mockResolvedValue({ ...enabledUser })

      await expect(service.login('admin', 'correctpassword', 'ZZZZ-ZZZZ')).rejects.toMatchObject({
        response: { code: 'OTP_INVALID' },
      })
    })
  })

  describe('totpSetup', () => {
    it('stores a pending secret without enabling TOTP', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, username: 'admin', totpEnabled: false })
      prisma.user.update.mockResolvedValue({})

      const result = await service.totpSetup(1)

      expect(result.secret).toBe('GENERATEDSECRET')
      expect(result.otpauthUri).toContain('GENERATEDSECRET')
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { totpPendingSecret: 'enc:GENERATEDSECRET' },
      })
    })
  })

  describe('totpVerify', () => {
    it('enables TOTP and returns 8 recovery codes on a valid code', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        username: 'admin',
        totpEnabled: false,
        totpPendingSecret: 'enc:GENERATEDSECRET',
      })
      prisma.user.update.mockResolvedValue({})
      totpMock.verifyTotp.mockReturnValue(0)

      const result = await service.totpVerify(1, '123456')

      expect(result.recoveryCodes).toHaveLength(8)
      result.recoveryCodes.forEach((c) => expect(c).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/))
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totpEnabled: true,
            totpSecret: 'enc:GENERATEDSECRET',
            totpPendingSecret: null,
          }),
        }),
      )
    })

    it('throws TOTP_ALREADY_ENABLED when TOTP is already enabled', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, totpEnabled: true })
      await expect(service.totpVerify(1, '123456')).rejects.toBeInstanceOf(ConflictException)
    })

    it('throws TOTP_SETUP_REQUIRED when no pending secret exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, totpEnabled: false, totpPendingSecret: null })
      await expect(service.totpVerify(1, '123456')).rejects.toBeInstanceOf(BadRequestException)
    })

    it('throws OTP_INVALID on a wrong code', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        totpEnabled: false,
        totpPendingSecret: 'enc:GENERATEDSECRET',
      })
      totpMock.verifyTotp.mockReturnValue(null)
      await expect(service.totpVerify(1, '000000')).rejects.toBeInstanceOf(UnauthorizedException)
    })
  })

  describe('totpDisable', () => {
    it('disables TOTP when the current password is correct', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        passwordHash: 'hashed:correctpassword',
        totpEnabled: true,
      })
      prisma.user.update.mockResolvedValue({})

      await service.totpDisable(1, 'correctpassword')

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ totpEnabled: false }) }),
      )
    })

    it('throws when the current password is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        passwordHash: 'hashed:correctpassword',
        totpEnabled: true,
      })
      await expect(service.totpDisable(1, 'wrongpassword')).rejects.toBeInstanceOf(
        UnauthorizedException,
      )
      expect(prisma.user.update).not.toHaveBeenCalled()
    })

    it('throws TOTP_NOT_ENABLED when TOTP is not enabled', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        passwordHash: 'hashed:correctpassword',
        totpEnabled: false,
      })
      await expect(service.totpDisable(1, 'correctpassword')).rejects.toBeInstanceOf(
        BadRequestException,
      )
    })
  })

  describe('regenerateRecoveryCodes', () => {
    it('replaces recovery codes and returns 8 fresh codes', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        passwordHash: 'hashed:correctpassword',
        totpEnabled: true,
      })
      prisma.user.update.mockResolvedValue({})

      const result = await service.regenerateRecoveryCodes(1, 'correctpassword')

      expect(result.recoveryCodes).toHaveLength(8)
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ totpRecoveryCodes: expect.any(Array) }) }),
      )
    })

    it('throws when the current password is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 1,
        passwordHash: 'hashed:correctpassword',
        totpEnabled: true,
      })
      await expect(service.regenerateRecoveryCodes(1, 'wrongpassword')).rejects.toBeInstanceOf(
        UnauthorizedException,
      )
    })
  })

  describe('TOTP_RESET', () => {
    it('clears TOTP state once when TOTP_RESET is set and not yet applied', async () => {
      configService = createMockConfigService({ TOTP_RESET: true })
      service = new AuthService(prisma as never, jwtService as never, configService as never)
      prisma.user.findFirst.mockResolvedValue({ id: 1, totpResetApplied: false })
      prisma.user.update.mockResolvedValue({})

      await service.onModuleInit()

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ totpEnabled: false, totpResetApplied: true }),
        }),
      )
    })

    it('does nothing when TOTP_RESET was already applied', async () => {
      configService = createMockConfigService({ TOTP_RESET: true })
      service = new AuthService(prisma as never, jwtService as never, configService as never)
      prisma.user.findFirst.mockResolvedValue({ id: 1, totpResetApplied: true })

      await service.onModuleInit()

      expect(prisma.user.update).not.toHaveBeenCalled()
    })

    it('does nothing when TOTP_RESET is not set', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 1, totpResetApplied: false })

      await service.onModuleInit()

      expect(prisma.user.update).not.toHaveBeenCalled()
    })
  })
})
