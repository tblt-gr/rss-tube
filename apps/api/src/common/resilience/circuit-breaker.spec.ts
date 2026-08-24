import { describe, expect, it, vi } from 'vitest'
import { CircuitBreaker } from '@common/resilience/circuit-breaker'
import { isTransientHttpFailure } from '@common/resilience/http-failure'

describe('CircuitBreaker', () => {
  it('resets consecutive failures when an excluded client error occurs', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      resetTimeoutMs: 30_000,
      shouldCountFailure: isTransientHttpFailure,
    })
    const serverError = Object.assign(new Error('server error'), { response: { status: 500 } })
    const notFound = Object.assign(new Error('not found'), { response: { status: 404 } })

    await expect(breaker.execute(() => Promise.reject(serverError))).rejects.toThrow('server error')
    await expect(breaker.execute(() => Promise.reject(notFound))).rejects.toThrow('not found')
    await expect(breaker.execute(() => Promise.reject(serverError))).rejects.toThrow('server error')

    const recovery = vi.fn().mockResolvedValue('ok')
    await expect(breaker.execute(recovery)).resolves.toBe('ok')
    expect(recovery).toHaveBeenCalledOnce()
  })

  it.each([
    [404, false],
    [408, true],
    [425, true],
    [429, true],
    [500, true],
  ])('classifies HTTP status %i as countable=%s', (status, expected) => {
    expect(isTransientHttpFailure({ response: { status } })).toBe(expected)
  })
})
