import { createHash, randomBytes, randomInt } from 'crypto'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { Cron, CronExpression } from '@nestjs/schedule'
import { compare, hash, hashSync } from 'bcryptjs'
import { ErrorCode } from '@shared/errors'
import type { AuthStatusResponse, MeResponse, TotpSetupResponse } from '@shared/schemas/auth.schema'
import type { Env } from '@config/env.schema'
import { PrismaService } from '@database/prisma.service'
import { decrypt, encrypt } from '@modules/auth/totp-crypto'
import { buildOtpauthUri, generateTotpSecret, TOTP_STEP_SIZE, verifyTotp } from '@modules/auth/totp'

const BCRYPT_ROUNDS = 12
const REVOKED_TOKEN_RETENTION_DAYS = 30
const RECOVERY_CODE_COUNT = 8
const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const RECOVERY_CODE_REGEX = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/i
const TOTP_CODE_REGEX = /^\d{6}$/

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export interface JwtPayload {
  sub: number
  ver: number
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name)
  private readonly authEnabled: boolean
  private readonly dummyHash: string
  private readonly totpEncryptionKey: string

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env>,
  ) {
    this.authEnabled = this.configService.get('AUTH_ENABLED') as unknown as boolean
    this.dummyHash = hashSync(randomBytes(16).toString('hex'), BCRYPT_ROUNDS)
    this.totpEncryptionKey = this.configService.get('TOTP_ENCRYPTION_KEY') ?? ''
  }

  async onModuleInit() {
    if (!this.authEnabled) {
      this.logger.warn('Authentication is disabled — do not expose this instance to the internet')
    }
    await this.applyTotpReset()
  }

  private async applyTotpReset(): Promise<void> {
    const resetRequested = this.configService.get('TOTP_RESET') as unknown as boolean
    if (!resetRequested) {
      return
    }
    const user = await this.prisma.user.findFirst()
    if (!user || user.totpResetApplied) {
      return
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        totpSecret: null,
        totpPendingSecret: null,
        totpEnabled: false,
        totpRecoveryCodes: [],
        totpLastUsedStep: null,
        totpResetApplied: true,
      },
    })
    this.logger.warn(
      'TOTP_RESET triggered: two-factor authentication has been disabled and secrets cleared',
    )
  }

  isAuthEnabled(): boolean {
    return this.authEnabled
  }

  async getStatus(): Promise<AuthStatusResponse> {
    const user = await this.prisma.user.findFirst({ select: { id: true } })
    return {
      setupRequired: user === null,
      authEnabled: this.authEnabled,
    }
  }

  private generateRecoveryCodes(): string[] {
    const codes: string[] = []
    for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
      let code = ''
      for (let j = 0; j < 8; j++) {
        if (j === 4) {
          code += '-'
        }
        code += RECOVERY_CODE_ALPHABET[randomInt(RECOVERY_CODE_ALPHABET.length)]
      }
      codes.push(code)
    }
    return codes
  }

  private async hashRecoveryCodes(codes: string[]): Promise<string[]> {
    return Promise.all(codes.map((code) => hash(code, BCRYPT_ROUNDS)))
  }

  private decryptSecret(payload: string): string {
    try {
      return decrypt(payload, this.totpEncryptionKey)
    } catch {
      this.logger.error(
        'Failed to decrypt a stored TOTP secret — TOTP_ENCRYPTION_KEY may have changed or the value is corrupted',
      )
      throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
    }
  }

  async setup(username: string, password: string): Promise<void> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const count = await this.prisma.user.count()
    if (count > 0) {
      throw new ForbiddenException({ code: ErrorCode.SETUP_ALREADY_DONE })
    }

    const passwordHash = await hash(password, BCRYPT_ROUNDS)

    try {
      await this.prisma.user.create({
        data: { id: 1, username, passwordHash },
      })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ForbiddenException({ code: ErrorCode.SETUP_ALREADY_DONE })
      }
      throw e
    }
  }

  async login(
    username: string,
    password: string,
    otp?: string,
  ): Promise<{ accessToken: string; refreshToken: string; recoveryUsed?: boolean }> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }

    const user = await this.prisma.user.findFirst()

    const candidateHash = user?.passwordHash ?? this.dummyHash
    const passwordMatch = await compare(password, candidateHash)

    if (!user || user.username !== username || !passwordMatch) {
      this.logger.warn(`Failed login attempt for username ${JSON.stringify(username)}`)
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }

    let recoveryUsed = false

    if (user.totpEnabled) {
      if (!otp) {
        throw new UnauthorizedException({ code: ErrorCode.OTP_REQUIRED })
      }

      if (RECOVERY_CODE_REGEX.test(otp)) {
        const normalized = otp.toUpperCase()
        const matches = await Promise.all(
          user.totpRecoveryCodes.map((stored) => compare(normalized, stored)),
        )
        const matchIndex = matches.findIndex(Boolean)
        if (matchIndex === -1) {
          throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
        }
        const remainingCodes = user.totpRecoveryCodes.filter((_, i) => i !== matchIndex)
        const claimed = await this.prisma.user.updateMany({
          where: { id: user.id, totpRecoveryCodes: { equals: user.totpRecoveryCodes } },
          data: { totpRecoveryCodes: remainingCodes },
        })
        if (claimed.count === 0) {
          throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
        }
        recoveryUsed = true
      } else if (TOTP_CODE_REGEX.test(otp)) {
        if (!user.totpSecret) {
          throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
        }
        const secret = this.decryptSecret(user.totpSecret)
        const delta = verifyTotp(otp, secret)
        if (delta === null) {
          throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
        }
        const step = Math.floor(Date.now() / 1000 / TOTP_STEP_SIZE) + delta
        const claimed = await this.prisma.user.updateMany({
          where: {
            id: user.id,
            OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: step } }],
          },
          data: { totpLastUsedStep: step },
        })
        if (claimed.count === 0) {
          throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
        }
      } else {
        throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
      }
    }

    const accessToken = this.jwtService.sign(
      { sub: user.id, ver: user.tokenVersion },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )

    const rawRefreshToken = randomBytes(32).toString('hex')
    const expiresAt = this.refreshExpiresAt()

    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(rawRefreshToken), expiresAt },
    })

    return { accessToken, refreshToken: rawRefreshToken, recoveryUsed }
  }

  async totpSetup(userId: number): Promise<TotpSetupResponse> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
    if (user.totpEnabled) {
      throw new ConflictException({ code: ErrorCode.TOTP_ALREADY_ENABLED })
    }
    const secret = generateTotpSecret()
    const otpauthUri = buildOtpauthUri(user.username, secret)
    await this.prisma.user.update({
      where: { id: user.id },
      data: { totpPendingSecret: encrypt(secret, this.totpEncryptionKey) },
    })
    return { otpauthUri, secret }
  }

  async totpVerify(userId: number, otp: string): Promise<{ recoveryCodes: string[] }> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
    if (user.totpEnabled) {
      throw new ConflictException({ code: ErrorCode.TOTP_ALREADY_ENABLED })
    }
    if (!user.totpPendingSecret) {
      throw new BadRequestException({ code: ErrorCode.TOTP_SETUP_REQUIRED })
    }
    const secret = this.decryptSecret(user.totpPendingSecret)
    const delta = verifyTotp(otp, secret)
    if (delta === null) {
      throw new UnauthorizedException({ code: ErrorCode.OTP_INVALID })
    }
    const step = Math.floor(Date.now() / 1000 / TOTP_STEP_SIZE) + delta
    const recoveryCodes = this.generateRecoveryCodes()
    const recoveryCodeHashes = await this.hashRecoveryCodes(recoveryCodes)
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        totpSecret: user.totpPendingSecret,
        totpPendingSecret: null,
        totpEnabled: true,
        totpRecoveryCodes: recoveryCodeHashes,
        totpLastUsedStep: step,
      },
    })
    return { recoveryCodes }
  }

  async totpDisable(userId: number, currentPassword: string): Promise<void> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    const passwordMatch = await compare(currentPassword, user?.passwordHash ?? this.dummyHash)
    if (!user || !passwordMatch) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }
    if (!user.totpEnabled) {
      throw new BadRequestException({ code: ErrorCode.TOTP_NOT_ENABLED })
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        totpSecret: null,
        totpPendingSecret: null,
        totpEnabled: false,
        totpRecoveryCodes: [],
        totpLastUsedStep: null,
      },
    })
  }

  async regenerateRecoveryCodes(
    userId: number,
    currentPassword: string,
  ): Promise<{ recoveryCodes: string[] }> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    const passwordMatch = await compare(currentPassword, user?.passwordHash ?? this.dummyHash)
    if (!user || !passwordMatch) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }
    if (!user.totpEnabled) {
      throw new BadRequestException({ code: ErrorCode.TOTP_NOT_ENABLED })
    }
    const recoveryCodes = this.generateRecoveryCodes()
    const recoveryCodeHashes = await this.hashRecoveryCodes(recoveryCodes)
    await this.prisma.user.update({
      where: { id: user.id },
      data: { totpRecoveryCodes: recoveryCodeHashes },
    })
    return { recoveryCodes }
  }

  async refresh(rawRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }

    const tokenHash = sha256(rawRefreshToken)

    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    })

    if (!existing) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    if (existing.expiresAt <= new Date()) {
      await this.prisma.refreshToken.delete({ where: { id: existing.id } })
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    if (claimed.count === 0) {
      await this.prisma.refreshToken.deleteMany({ where: { userId: existing.userId } })
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    const user = existing.user
    const accessToken = this.jwtService.sign(
      { sub: user.id, ver: user.tokenVersion },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )

    const rawNewRefreshToken = randomBytes(32).toString('hex')
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawNewRefreshToken),
        expiresAt: this.refreshExpiresAt(),
      },
    })

    return { accessToken, refreshToken: rawNewRefreshToken }
  }

  async logout(rawRefreshToken: string): Promise<void> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }

    const tokenHash = sha256(rawRefreshToken)
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async getMe(userId: number): Promise<MeResponse> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
    return { username: user.username, totpEnabled: user.totpEnabled }
  }

  async changeUsername(
    userId: number,
    newUsername: string,
    currentPassword: string,
  ): Promise<MeResponse> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, totpEnabled: true },
    })
    const passwordMatch = await compare(currentPassword, user?.passwordHash ?? this.dummyHash)

    if (!user || !passwordMatch) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }

    try {
      await this.prisma.user.update({ where: { id: userId }, data: { username: newUsername } })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ code: ErrorCode.USERNAME_TAKEN })
      }
      throw e
    }

    return { username: newUsername, totpEnabled: user.totpEnabled }
  }

  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    })
    const passwordMatch = await compare(currentPassword, user?.passwordHash ?? this.dummyHash)

    if (!user || !passwordMatch) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }

    const passwordHash = await hash(newPassword, BCRYPT_ROUNDS)
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    })

    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupExpiredTokens(): Promise<void> {
    const cutoff = new Date(Date.now() - REVOKED_TOKEN_RETENTION_DAYS * 24 * 60 * 60 * 1000)
    const { count } = await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }],
      },
    })
    if (count > 0) {
      this.logger.log(`Cleaned up ${count} expired/revoked refresh tokens`)
    }
  }

  getRefreshMaxAgeSeconds(): number {
    const days = this.parseRefreshExpiry(this.configService.get('JWT_REFRESH_EXPIRY') ?? '30d')
    return Math.round(days * 24 * 60 * 60)
  }

  private refreshExpiresAt(): Date {
    const days = this.parseRefreshExpiry(this.configService.get('JWT_REFRESH_EXPIRY') ?? '30d')
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  }

  private parseRefreshExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([dhm])$/)
    if (!match) {
      throw new Error(`Invalid JWT_REFRESH_EXPIRY format: ${expiry}`)
    }
    const value = parseInt(match[1], 10)
    const unit = match[2]
    if (unit === 'h') return value / 24
    if (unit === 'm') return value / (24 * 60)
    return value
  }
}
