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
  UseGuards,
} from '@nestjs/common'
import { FastifyReply, FastifyRequest } from 'fastify'
import { ErrorCode } from '@shared/errors'
import { ConfigService } from '@nestjs/config'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import type { Env } from '../../config/env.schema.js'
import type { JwtPayload } from './auth.service.js'
import { AuthService } from './auth.service.js'
import {
  type LoginBody,
  LoginBodySchema,
  type SetupBody,
  SetupBodySchema,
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
  async getStatus() {
    return this.authService.getStatus()
  }

  @Post('setup')
  @HttpCode(HttpStatus.CREATED)
  async setup(
    @Body(new ZodValidationPipe(SetupBodySchema)) body: SetupBody,
  ): Promise<{ ok: boolean }> {
    await this.authService.setup(body.username, body.password)
    return { ok: true }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(LoginBodySchema)) body: LoginBody,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { accessToken, refreshToken } = await this.authService.login(body.username, body.password)

    reply.setCookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: this.cookiePath,
      maxAge: this.authService.getRefreshMaxAgeSeconds(),
    })

    return { accessToken }
  }

  @Post('refresh')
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
  @UseGuards(JwtAuthGuard)
  async getMe(@Req() request: FastifyRequest) {
    const user = (request as FastifyRequest & { user: JwtPayload }).user
    return this.authService.getMe(user.sub)
  }

  @Patch('account/username')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changeUsername(
    @Req() request: FastifyRequest,
    @Body(new ZodValidationPipe(UpdateUsernameBodySchema)) body: UpdateUsernameBody,
  ) {
    const user = (request as FastifyRequest & { user: JwtPayload }).user
    return this.authService.changeUsername(user.sub, body.username, body.currentPassword)
  }

  @Patch('account/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @Req() request: FastifyRequest,
    @Body(new ZodValidationPipe(UpdatePasswordBodySchema)) body: UpdatePasswordBody,
  ) {
    const user = (request as FastifyRequest & { user: JwtPayload }).user
    const rawToken = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies?.[
      REFRESH_COOKIE
    ]
    await this.authService.changePassword(
      user.sub,
      body.currentPassword,
      body.newPassword,
      rawToken,
    )
  }
}
