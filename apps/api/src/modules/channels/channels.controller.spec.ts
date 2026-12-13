import 'reflect-metadata'
import { BadRequestException, RequestMethod } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'
import { IS_PUBLIC_KEY } from '@common/decorators/public.decorator'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { ResolveChannelQuerySchema } from '@shared/schemas/channel.schema'
import { ChannelsController } from '@modules/channels/channels.controller'

describe('ChannelsController.resolve', () => {
  const handler = ChannelsController.prototype.resolve

  it('passes the validated input to the service', async () => {
    const resolved = { youtubeChannelId: 'UCabc', name: null }
    const service = { resolve: vi.fn().mockResolvedValue(resolved) }
    const controller = new ChannelsController(service as never)

    await expect(controller.resolve({ input: '@handle' })).resolves.toEqual(resolved)
    expect(service.resolve).toHaveBeenCalledWith('@handle')
  })

  it('is a private GET route declared before the :id route', () => {
    expect(Reflect.getMetadata('path', handler)).toBe('resolve')
    expect(Reflect.getMetadata('method', handler)).toBe(RequestMethod.GET)
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBeUndefined()
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, ChannelsController)).toBeUndefined()

    const methods = Object.getOwnPropertyNames(ChannelsController.prototype)
    expect(methods.indexOf('resolve')).toBeLessThan(methods.indexOf('findOne'))
  })

  it('validates the input', () => {
    const pipe = new ZodValidationPipe(ResolveChannelQuerySchema)

    expect(pipe.transform({ input: '  @handle  ' }, { type: 'query' })).toEqual({
      input: '@handle',
    })
    for (const query of [{}, { input: '   ' }, { input: 'a'.repeat(256) }, { input: ['a', 'b'] }]) {
      expect(() => pipe.transform(query, { type: 'query' })).toThrow(BadRequestException)
    }
  })
})
