import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { FastifyRequest } from 'fastify'
import { ErrorCode } from '@shared/errors'
import type { Env } from '@config/env.schema'
import type { JwtPayload } from '@modules/auth/auth.service'
import { JWT_ALGORITHMS } from '@modules/auth/jwt-algorithms'
import { PrismaService } from '@database/prisma.service'
import { IS_PUBLIC_KEY } from '@common/decorators/public.decorator'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env>,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const authEnabled = this.configService.get('AUTH_ENABLED') as unknown as boolean
    if (!authEnabled) return true

    const request = context.switchToHttp().getRequest<FastifyRequest>()
    const authHeader = request.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    const token = authHeader.slice(7)

    let payload: JwtPayload
    try {
      payload = this.jwtService.verify<JwtPayload>(token, { algorithms: JWT_ALGORITHMS })
    } catch {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    })

    if (!user || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    ;(request as FastifyRequest & { user: JwtPayload }).user = payload
    return true
  }
}
