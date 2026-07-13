import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common'
import { FastifyReply } from 'fastify'
import { ErrorCode } from '@shared/errors'
import { ConfigService } from '@nestjs/config'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { Cookie } from '@common/decorators/cookie.decorator'
import { CurrentUser } from '@common/decorators/current-user.decorator'
import { Public } from '@common/decorators/public.decorator'
import type { Env } from '@config/env.schema'
import type { JwtPayload } from '@modules/auth/auth.service'
import { AuthService } from '@modules/auth/auth.service'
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
  async refresh(
    @Cookie(REFRESH_COOKIE) rawToken: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    if (!this.authService.isAuthEnabled()) {
      throw new ForbiddenException()
    }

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
  async logout(
    @Cookie(REFRESH_COOKIE) rawToken: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    if (rawToken && this.authService.isAuthEnabled()) {
      await this.authService.logout(rawToken)
    }

    reply.clearCookie(REFRESH_COOKIE, { path: this.cookiePath })
  }

  @Get('me')
  async getMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub)
  }

  @Patch('account/username')
  @HttpCode(HttpStatus.OK)
  async changeUsername(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(UpdateUsernameBodySchema)) body: UpdateUsernameBody,
  ) {
    return this.authService.changeUsername(user.sub, body.username, body.currentPassword)
  }

  @Patch('account/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(UpdatePasswordBodySchema)) body: UpdatePasswordBody,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.authService.changePassword(user.sub, body.currentPassword, body.newPassword)
    reply.clearCookie(REFRESH_COOKIE, { path: this.cookiePath })
  }

  @Post('totp/setup')
  @HttpCode(HttpStatus.OK)
  async totpSetup(@CurrentUser() user: JwtPayload) {
    return this.authService.totpSetup(user.sub)
  }

  @Post('totp/verify')
  @HttpCode(HttpStatus.OK)
  async totpVerify(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpVerifyBodySchema)) body: TotpVerifyBody,
  ) {
    return this.authService.totpVerify(user.sub, body.otp)
  }

  @Post('totp/disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  async totpDisable(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpDisableBodySchema)) body: TotpDisableBody,
  ) {
    await this.authService.totpDisable(user.sub, body.currentPassword)
  }

  @Post('totp/regenerate-recovery-codes')
  @HttpCode(HttpStatus.OK)
  async regenerateRecoveryCodes(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpRegenerateBodySchema)) body: TotpRegenerateBody,
  ) {
    return this.authService.regenerateRecoveryCodes(user.sub, body.currentPassword)
  }
}
