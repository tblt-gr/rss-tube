import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { FastifyRequest } from 'fastify'
import { ErrorCode } from '@shared/errors'
import type { Env } from '../../config/env.schema.js'
import type { JwtPayload } from '../../modules/auth/auth.service.js'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const authEnabled = this.configService.get('AUTH_ENABLED') as unknown as boolean
    if (!authEnabled) return true

    const request = context.switchToHttp().getRequest<FastifyRequest>()
    const authHeader = request.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    const token = authHeader.slice(7)

    try {
      const payload = this.jwtService.verify<JwtPayload>(token)
      ;(request as FastifyRequest & { user: JwtPayload }).user = payload
      return true
    } catch {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }
  }
}
