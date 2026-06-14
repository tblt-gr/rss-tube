import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { FastifyRequest } from 'fastify'
import type { JwtPayload } from '../../modules/auth/auth.service.js'

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload | undefined => {
    const request = ctx.switchToHttp().getRequest<FastifyRequest & { user?: JwtPayload }>()
    return request.user
  },
)
