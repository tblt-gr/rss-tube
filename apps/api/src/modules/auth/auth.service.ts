import { randomBytes } from 'crypto'
import {
  ForbiddenException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { hash, compare } from 'bcryptjs'
import { ErrorCode } from '@shared/errors'
import type { AuthStatusResponse, LoginResponse, MeResponse } from '@shared/schemas/auth.schema'
import type { Env } from '../../config/env.schema.js'
import { PrismaService } from '../../database/prisma.service.js'

const BCRYPT_ROUNDS = 12

export interface JwtPayload {
  sub: number
  username: string
  jti: string
}

@Injectable()
export class AuthService implements OnModuleInit {
  private authEnabled: boolean

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env>,
  ) {
    this.authEnabled = this.configService.get('AUTH_ENABLED') as unknown as boolean
  }

  onModuleInit() {
    if (!this.authEnabled) {
      console.warn(
        '[WARNING] Authentication is disabled — do not expose this instance to the internet',
      )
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
    const count = await this.prisma.user.count()
    if (count > 0) {
      throw new ForbiddenException({ code: ErrorCode.SETUP_ALREADY_DONE })
    }

    const passwordHash = await hash(password, BCRYPT_ROUNDS)

    await this.prisma.user.create({
      data: { id: 1, username, passwordHash },
    })
  }

  async login(
    username: string,
    password: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const dummyHash = '$2a$12$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

    const user = await this.prisma.user.findFirst()

    const candidateHash = user?.passwordHash ?? dummyHash
    const passwordMatch = await compare(password, candidateHash)

    if (!user || user.username !== username || !passwordMatch) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_CREDENTIALS })
    }

    const jti = randomBytes(16).toString('hex')
    const accessToken = this.jwtService.sign(
      { sub: user.id, username: user.username, jti },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )

    const rawRefreshToken = randomBytes(32).toString('hex')
    const refreshTokenHash = await hash(rawRefreshToken, BCRYPT_ROUNDS)

    const refreshExpiryDays = this.parseRefreshExpiry(
      this.configService.get('JWT_REFRESH_EXPIRY') ?? '30d',
    )
    const expiresAt = new Date(Date.now() + refreshExpiryDays * 24 * 60 * 60 * 1000)

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
      },
    })

    return { accessToken, refreshToken: rawRefreshToken }
  }

  async refresh(rawRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const tokens = await this.prisma.refreshToken.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    })

    let matchedToken: (typeof tokens)[0] | undefined

    for (const token of tokens) {
      const matches = await compare(rawRefreshToken, token.tokenHash)
      if (matches) {
        matchedToken = token
        break
      }
    }

    if (!matchedToken) {
      await this.detectReuseAndInvalidate(rawRefreshToken)
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    await this.prisma.refreshToken.update({
      where: { id: matchedToken.id },
      data: { revokedAt: new Date() },
    })

    const user = matchedToken.user
    const jti = randomBytes(16).toString('hex')
    const accessToken = this.jwtService.sign(
      { sub: user.id, username: user.username, jti },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )

    const rawNewRefreshToken = randomBytes(32).toString('hex')
    const refreshTokenHash = await hash(rawNewRefreshToken, BCRYPT_ROUNDS)

    const refreshExpiryDays = this.parseRefreshExpiry(
      this.configService.get('JWT_REFRESH_EXPIRY') ?? '30d',
    )
    const expiresAt = new Date(Date.now() + refreshExpiryDays * 24 * 60 * 60 * 1000)

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
      },
    })

    return { accessToken, refreshToken: rawNewRefreshToken }
  }

  async logout(rawRefreshToken: string): Promise<void> {
    const tokens = await this.prisma.refreshToken.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    })

    for (const token of tokens) {
      const matches = await compare(rawRefreshToken, token.tokenHash)
      if (matches) {
        await this.prisma.refreshToken.update({
          where: { id: token.id },
          data: { revokedAt: new Date() },
        })
        return
      }
    }
  }

  async getMe(userId: number): Promise<MeResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
    return { username: user.username }
  }

  async validateJwtPayload(payload: JwtPayload): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } })
    return !!user
  }

  private async detectReuseAndInvalidate(rawToken: string): Promise<void> {
    const revokedTokens = await this.prisma.refreshToken.findMany({
      where: { revokedAt: { not: null } },
    })

    for (const token of revokedTokens) {
      const matches = await compare(rawToken, token.tokenHash)
      if (matches) {
        await this.prisma.refreshToken.deleteMany({
          where: { userId: token.userId },
        })
        return
      }
    }
  }

  async getLoginResponse(userId: number): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new UnauthorizedException()
    const jti = randomBytes(16).toString('hex')
    const accessToken = this.jwtService.sign(
      { sub: user.id, username: user.username, jti },
      { expiresIn: this.configService.get('JWT_EXPIRY') ?? '15m' },
    )
    return { accessToken }
  }

  private parseRefreshExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([dhm])$/)
    if (!match) return 30
    const value = parseInt(match[1], 10)
    const unit = match[2]
    if (unit === 'd') return value
    if (unit === 'h') return value / 24
    if (unit === 'm') return value / (24 * 60)
    return 30
  }
}
