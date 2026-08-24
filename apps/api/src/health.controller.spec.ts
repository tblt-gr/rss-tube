import { describe, expect, it, vi } from 'vitest'
import { ServiceUnavailableException } from '@nestjs/common'
import { HealthController } from './health.controller'
import type { PrismaService } from '@database/prisma.service'

describe('HealthController', () => {
  it('reports healthy when the database ping succeeds', async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ '?column?': 1 }])
    const controller = new HealthController({ $queryRaw: queryRaw } as unknown as PrismaService)

    await expect(controller.check()).resolves.toEqual({ status: 'ok' })
    expect(queryRaw).toHaveBeenCalledOnce()
  })

  it('reports service unavailable when the database ping fails', async () => {
    const queryRaw = vi.fn().mockRejectedValue(new Error('database unavailable'))
    const controller = new HealthController({ $queryRaw: queryRaw } as unknown as PrismaService)

    const healthCheck = controller.check()

    await expect(healthCheck).rejects.toBeInstanceOf(ServiceUnavailableException)
    await expect(healthCheck).rejects.toMatchObject({
      status: 503,
      response: { status: 'error', database: 'unavailable' },
    })
  })
})
