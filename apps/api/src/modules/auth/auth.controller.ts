import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common'
import { FastifyReply, FastifyRequest } from 'fastify'
import { ErrorCode } from '@shared/errors'
import { ConfigService } from '@nestjs/config'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'
import { Public } from '../../common/decorators/public.decorator.js'
import type { Env } from '../../config/env.schema.js'
import type { JwtPayload } from './auth.service.js'
import { AuthService } from './auth.service.js'
import {
  type LoginBody,
  LoginBodySchema,
  type SetupBody,
  SetupBodySchema,
  type TotpDisableBody,
  TotpDisableBodySchema,
  type TotpRegenerateBody,
  TotpRegenerateBodySchema,
  type TotpVerifyBody,
  TotpVerifyBodySchema,
  type UpdatePasswordBody,
  UpdatePasswordBodySchema,
  type UpdateUsernameBody,
  UpdateUsernameBodySchema,
} from '@shared/schemas/auth.schema'

const REFRESH_COOKIE = 'refresh_token'

@Controller('auth')
export class AuthController {
  private readonly cookiePath: string

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService<Env>,
  ) {
    this.cookiePath = this.configService.get('REFRESH_COOKIE_PATH') ?? '/'
  }

  @Get('status')
  @Public()
  async getStatus() {
    return this.authService.getStatus()
  }

  @Post('setup')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async setup(
    @Body(new ZodValidationPipe(SetupBodySchema)) body: SetupBody,
  ): Promise<{ ok: boolean }> {
    await this.authService.setup(body.username, body.password)
    return { ok: true }
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(LoginBodySchema)) body: LoginBody,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { accessToken, refreshToken, recoveryUsed } = await this.authService.login(
      body.username,
      body.password,
      body.otp,
    )

    reply.setCookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: this.cookiePath,
      maxAge: this.authService.getRefreshMaxAgeSeconds(),
    })

    return recoveryUsed ? { accessToken, recoveryUsed } : { accessToken }
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const rawToken = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies?.[
      REFRESH_COOKIE
    ]

    if (!rawToken) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    const { accessToken, refreshToken } = await this.authService.refresh(rawToken)

    reply.setCookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: this.cookiePath,
      maxAge: this.authService.getRefreshMaxAgeSeconds(),
    })

    return { accessToken }
  }

  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const rawToken = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies?.[
      REFRESH_COOKIE
    ]

    if (rawToken) {
      await this.authService.logout(rawToken)
    }

    reply.clearCookie(REFRESH_COOKIE, { path: this.cookiePath })
  }

  @Get('me')
  async getMe(@CurrentUser() user: JwtPayload | undefined) {
    return this.authService.getMe(user?.sub ?? 0)
  }

  @Patch('account/username')
  @HttpCode(HttpStatus.OK)
  async changeUsername(
    @CurrentUser() user: JwtPayload | undefined,
    @Body(new ZodValidationPipe(UpdateUsernameBodySchema)) body: UpdateUsernameBody,
  ) {
    return this.authService.changeUsername(user?.sub ?? 0, body.username, body.currentPassword)
  }

  @Patch('account/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: JwtPayload | undefined,
    @Body(new ZodValidationPipe(UpdatePasswordBodySchema)) body: UpdatePasswordBody,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.authService.changePassword(user?.sub ?? 0, body.currentPassword, body.newPassword)
    reply.clearCookie(REFRESH_COOKIE, { path: this.cookiePath })
  }

  @Post('totp/setup')
  @HttpCode(HttpStatus.OK)
  async totpSetup(@CurrentUser() user: JwtPayload | undefined) {
    return this.authService.totpSetup(user?.sub ?? 0)
  }

  @Post('totp/verify')
  @HttpCode(HttpStatus.OK)
  async totpVerify(
    @CurrentUser() user: JwtPayload | undefined,
    @Body(new ZodValidationPipe(TotpVerifyBodySchema)) body: TotpVerifyBody,
  ) {
    return this.authService.totpVerify(user?.sub ?? 0, body.otp)
  }

  @Post('totp/disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  async totpDisable(
    @CurrentUser() user: JwtPayload | undefined,
    @Body(new ZodValidationPipe(TotpDisableBodySchema)) body: TotpDisableBody,
  ) {
    await this.authService.totpDisable(user?.sub ?? 0, body.currentPassword)
  }

  @Post('totp/regenerate-recovery-codes')
  @HttpCode(HttpStatus.OK)
  async regenerateRecoveryCodes(
    @CurrentUser() user: JwtPayload | undefined,
    @Body(new ZodValidationPipe(TotpRegenerateBodySchema)) body: TotpRegenerateBody,
  ) {
    return this.authService.regenerateRecoveryCodes(user?.sub ?? 0, body.currentPassword)
  }
}
