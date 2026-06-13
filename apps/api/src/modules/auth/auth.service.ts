import { createHash, randomBytes } from 'crypto'
import {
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
import type { AuthStatusResponse, MeResponse } from '@shared/schemas/auth.schema'
import type { Env } from '../../config/env.schema.js'
import { PrismaService } from '../../database/prisma.service.js'

const BCRYPT_ROUNDS = 12
const REVOKED_TOKEN_RETENTION_DAYS = 30

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export interface JwtPayload {
  sub: number
  username: string
  ver: number
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name)
  private authEnabled: boolean
  private readonly dummyHash: string

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env>,
  ) {
    this.authEnabled = this.configService.get('AUTH_ENABLED') as unknown as boolean
    this.dummyHash = hashSync(randomBytes(16).toString('hex'), BCRYPT_ROUNDS)
  }

  onModuleInit() {
    if (!this.authEnabled) {
      this.logger.warn('Authentication is disabled — do not expose this instance to the internet')
    }
  }

  isAuthEnabled(): boolean {
    return this.authEnabled
  }

  async getStatus(): Promise<AuthStatusResponse> {
    const userCount = await this.prisma.user.count()
    return {
      setupRequired: userCount === 0,
      authEnabled: this.authEnabled,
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
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!this.authEnabled) {
      throw new ForbiddenException()
    }

    const user = await this.prisma.user.findFirst()

    const candidateHash = user?.passwordHash ?? this.dummyHash
    const passwordMatch = await compare(password, candidateHash)

    if (!user || user.username !== username || !passwordMatch) {
      this.logger.warn(`Failed login attempt for username "${username}"`)
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }

    const accessToken = this.jwtService.sign(
      { sub: user.id, username: user.username, ver: user.tokenVersion },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )

    const rawRefreshToken = randomBytes(32).toString('hex')
    const expiresAt = this.refreshExpiresAt()

    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(rawRefreshToken), expiresAt },
    })

    return { accessToken, refreshToken: rawRefreshToken }
  }

  async refresh(rawRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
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
      { sub: user.id, username: user.username, ver: user.tokenVersion },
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
    const tokenHash = sha256(rawRefreshToken)
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async getMe(userId: number): Promise<MeResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
    return { username: user.username }
  }

  async changeUsername(
    userId: number,
    newUsername: string,
    currentPassword: string,
  ): Promise<MeResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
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

    return { username: newUsername }
  }

  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    currentRefreshToken?: string,
  ): Promise<void> {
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

    const currentTokenHash = currentRefreshToken ? sha256(currentRefreshToken) : null
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentTokenHash ? { NOT: { tokenHash: currentTokenHash } } : {}),
      },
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
