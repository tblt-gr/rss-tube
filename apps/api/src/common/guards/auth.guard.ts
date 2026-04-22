import { timingSafeEqual } from 'crypto'
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { FastifyRequest } from 'fastify'
import { ErrorCode } from '@shared/errors'

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<FastifyRequest>()
    const authHeader = request.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    const token = authHeader.slice(7)
    const apiToken = this.configService.get<string>('API_TOKEN')

    const a = Buffer.from(token)
    const b = Buffer.from(apiToken ?? '')
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException({ code: ErrorCode.UNAUTHORIZED })
    }

    return true
  }
}
