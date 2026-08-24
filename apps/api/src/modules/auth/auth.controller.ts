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
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger'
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
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_SECURITY_NAME } from '@modules/auth/auth.constants'
import {
  AuthStatusResponseDto,
  LoginBodyDto,
  LoginResponseDto,
  MeResponseDto,
  SetupBodyDto,
  SetupResponseDto,
  TotpDisableBodyDto,
  TotpRegenerateBodyDto,
  TotpSetupResponseDto,
  TotpVerifyBodyDto,
  TotpVerifyResponseDto,
  UpdatePasswordBodyDto,
  UpdateUsernameBodyDto,
} from '@common/openapi/openapi.dto'
import {
  LoginBodySchema,
  SetupBodySchema,
  TotpDisableBodySchema,
  TotpRegenerateBodySchema,
  TotpVerifyBodySchema,
  UpdatePasswordBodySchema,
  UpdateUsernameBodySchema,
} from '@shared/schemas/auth.schema'

@Controller('auth')
@ApiTags('auth')
export class AuthController {
  private readonly cookiePath: string

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService<Env>,
  ) {
    this.cookiePath = this.configService.get('REFRESH_COOKIE_PATH') ?? '/'
  }

  private setRefreshCookie(reply: FastifyReply, refreshToken: string): void {
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: this.cookiePath,
      maxAge: this.authService.getRefreshMaxAgeSeconds(),
    })
  }

  @Get('status')
  @Public()
  @ApiOkResponse({ type: AuthStatusResponseDto })
  async getStatus() {
    return this.authService.getStatus()
  }

  @Post('setup')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiBody({ type: SetupBodyDto })
  @ApiCreatedResponse({ type: SetupResponseDto })
  async setup(
    @Body(new ZodValidationPipe(SetupBodySchema)) body: SetupBodyDto,
  ): Promise<{ ok: boolean }> {
    await this.authService.setup(body.username, body.password)
    return { ok: true }
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    description: 'Returns an access token and stores the refresh token in an HTTP-only cookie.',
  })
  @ApiOkResponse({
    type: LoginResponseDto,
    headers: {
      'Set-Cookie': {
        description: 'Sets the HTTP-only refresh_token cookie.',
        schema: { type: 'string' },
      },
    },
  })
  async login(
    @Body(new ZodValidationPipe(LoginBodySchema)) body: LoginBodyDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { accessToken, refreshToken, recoveryUsed } = await this.authService.login(
      body.username,
      body.password,
      body.otp,
    )

    this.setRefreshCookie(reply, refreshToken)

    return recoveryUsed ? { accessToken, recoveryUsed } : { accessToken }
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_SECURITY_NAME)
  @ApiOperation({
    description: 'Rotates the refresh_token cookie and returns a new access token.',
  })
  @ApiOkResponse({
    type: LoginResponseDto,
    headers: {
      'Set-Cookie': {
        description: 'Replaces the HTTP-only refresh_token cookie with the rotated token.',
        schema: { type: 'string' },
      },
    },
  })
  async refresh(
    @Cookie(REFRESH_COOKIE_NAME) rawToken: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    if (!this.authService.isAuthEnabled()) {
      throw new ForbiddenException()
    }

    if (!rawToken) {
      throw new UnauthorizedException({ code: ErrorCode.INVALID_REFRESH_TOKEN })
    }

    const { accessToken, refreshToken } = await this.authService.refresh(rawToken)

    this.setRefreshCookie(reply, refreshToken)

    return { accessToken }
  }

  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    description: 'Revokes the refresh token when present and clears its HTTP-only cookie.',
  })
  @ApiNoContentResponse({
    headers: {
      'Set-Cookie': {
        description: 'Clears the refresh_token cookie.',
        schema: { type: 'string' },
      },
    },
  })
  async logout(
    @Cookie(REFRESH_COOKIE_NAME) rawToken: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    if (rawToken && this.authService.isAuthEnabled()) {
      await this.authService.logout(rawToken)
    }

    reply.clearCookie(REFRESH_COOKIE_NAME, { path: this.cookiePath })
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ type: MeResponseDto })
  async getMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub)
  }

  @Patch('account/username')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ type: MeResponseDto })
  async changeUsername(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(UpdateUsernameBodySchema)) body: UpdateUsernameBodyDto,
  ) {
    return this.authService.changeUsername(user.sub, body.username, body.currentPassword)
  }

  @Patch('account/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    description: 'Changes the password, revokes existing sessions, and clears the refresh cookie.',
  })
  @ApiNoContentResponse({
    headers: {
      'Set-Cookie': {
        description: 'Clears the refresh_token cookie.',
        schema: { type: 'string' },
      },
    },
  })
  async changePassword(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(UpdatePasswordBodySchema)) body: UpdatePasswordBodyDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.authService.changePassword(user.sub, body.currentPassword, body.newPassword)
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: this.cookiePath })
  }

  @Post('totp/setup')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ type: TotpSetupResponseDto })
  async totpSetup(@CurrentUser() user: JwtPayload) {
    return this.authService.totpSetup(user.sub)
  }

  @Post('totp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ type: TotpVerifyResponseDto })
  async totpVerify(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpVerifyBodySchema)) body: TotpVerifyBodyDto,
  ) {
    return this.authService.totpVerify(user.sub, body.otp)
  }

  @Post('totp/disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiNoContentResponse()
  async totpDisable(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpDisableBodySchema)) body: TotpDisableBodyDto,
  ) {
    await this.authService.totpDisable(user.sub, body.currentPassword)
  }

  @Post('totp/regenerate-recovery-codes')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ type: TotpVerifyResponseDto })
  async regenerateRecoveryCodes(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(TotpRegenerateBodySchema)) body: TotpRegenerateBodyDto,
  ) {
    return this.authService.regenerateRecoveryCodes(user.sub, body.currentPassword)
  }
}
