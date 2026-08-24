import type { FastifyReply } from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { ErrorCode } from '@shared/errors'
import { DataController } from '@modules/data/data.controller'
import type { DataService } from '@modules/data/data.service'

function createReply() {
  const reply = {
    status: vi.fn(),
    send: vi.fn().mockResolvedValue(undefined),
  }
  reply.status.mockReturnValue(reply)
  return reply
}

describe('DataController', () => {
  it.each([
    {},
    {
      importOptions: { mode: 'replace', types: ['settings'] },
      version: 'invalid',
    },
  ])('returns the stable API error format for an invalid streamed import', async (body) => {
    const controller = new DataController({} as DataService)
    const reply = createReply()

    await controller.importAllStream(body, reply as unknown as FastifyReply)

    expect(reply.status).toHaveBeenCalledWith(400)
    expect(reply.send).toHaveBeenCalledWith({
      statusCode: 400,
      message: { code: ErrorCode.INVALID_IMPORT_DATA },
    })
  })
})
