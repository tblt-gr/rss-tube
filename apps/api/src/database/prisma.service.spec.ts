import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Logger } from '@nestjs/common'
import { PrismaService } from '@database/prisma.service'

describe('PrismaService', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL

  beforeEach(() => {
    process.env.DATABASE_URL = 'postgresql://user:password@localhost:5432/rss_tube'
    vi.useFakeTimers()
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {})
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl
    }
  })

  it('retries connection with exponential backoff until it succeeds', async () => {
    const service = new PrismaService()
    const connect = vi.spyOn(service, '$connect').mockResolvedValue()
    const queryRaw = vi
      .spyOn(service, '$queryRaw')
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce([{ '?column?': 1 }])
    const disconnect = vi.spyOn(service, '$disconnect').mockResolvedValue()

    const initialization = service.onModuleInit()
    await vi.runAllTimersAsync()
    await initialization

    expect(connect).toHaveBeenCalledTimes(3)
    expect(queryRaw).toHaveBeenCalledTimes(3)
    expect(disconnect).toHaveBeenCalledTimes(2)
    expect(Logger.prototype.warn).toHaveBeenNthCalledWith(
      1,
      'Database connection attempt 1/5 failed; retrying in 250ms',
    )
    expect(Logger.prototype.warn).toHaveBeenNthCalledWith(
      2,
      'Database connection attempt 2/5 failed; retrying in 500ms',
    )
  })

  it('fails after the bounded number of attempts', async () => {
    const service = new PrismaService()
    const connect = vi.spyOn(service, '$connect').mockResolvedValue()
    const queryRaw = vi
      .spyOn(service, '$queryRaw')
      .mockRejectedValue(new Error('database unavailable'))
    const disconnect = vi.spyOn(service, '$disconnect').mockResolvedValue()

    const initialization = expect(service.onModuleInit()).rejects.toThrow('database unavailable')
    await vi.runAllTimersAsync()
    await initialization

    expect(connect).toHaveBeenCalledTimes(5)
    expect(queryRaw).toHaveBeenCalledTimes(5)
    expect(disconnect).toHaveBeenCalledTimes(5)
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      'Database connection failed after 5 attempts',
    )
  })
})
