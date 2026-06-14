import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { FastifyRequest } from 'fastify'

export const Cookies = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Record<string, string> | undefined => {
    const request = ctx
      .switchToHttp()
      .getRequest<FastifyRequest & { cookies?: Record<string, string> }>()
    return request.cookies
  },
)
