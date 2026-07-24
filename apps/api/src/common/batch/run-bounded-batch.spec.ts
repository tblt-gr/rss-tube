import { describe, expect, it, vi } from 'vitest'
import { runBoundedBatch } from '@common/batch/run-bounded-batch'

describe('runBoundedBatch', () => {
  it('never runs more than `concurrency` items at once', async () => {
    let inFlight = 0
    let maxInFlight = 0

    await runBoundedBatch([1, 2, 3, 4, 5], {
      concurrency: 2,
      delayMs: 0,
      onItem: async () => {
        inFlight++
        maxInFlight = Math.max(maxInFlight, inFlight)
        await new Promise((resolve) => setTimeout(resolve, 5))
        inFlight--
      },
      onProgress: () => {},
    })

    expect(maxInFlight).toBe(2)
  })

  it('reports processed count, total, and item on each progress callback', async () => {
    const progress: Array<[number, number, string]> = []

    await runBoundedBatch(['a', 'b', 'c'], {
      concurrency: 1,
      delayMs: 0,
      onItem: async () => {},
      onProgress: (processed, total, item) => progress.push([processed, total, item]),
    })

    expect(progress).toHaveLength(3)
    expect(progress.every(([, total]) => total === 3)).toBe(true)
    expect(progress.map(([processed]) => processed)).toEqual([1, 2, 3])
  })

  it('reports progress even when onItem throws', async () => {
    const onProgress = vi.fn()

    await runBoundedBatch([1], {
      concurrency: 1,
      delayMs: 0,
      onItem: async () => {
        throw new Error('boom')
      },
      onProgress,
    }).catch(() => {})

    expect(onProgress).toHaveBeenCalledWith(1, 1, 1)
  })

  it('skips remaining items once isCancelled returns true', async () => {
    let cancelled = false
    const processedItems: number[] = []

    await runBoundedBatch([1, 2, 3], {
      concurrency: 1,
      delayMs: 0,
      isCancelled: () => cancelled,
      onItem: async (item) => {
        processedItems.push(item)
        if (item === 1) cancelled = true
      },
      onProgress: () => {},
    })

    expect(processedItems).toEqual([1])
  })

  it('waits delayMs between items but not after the last one', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const timestamps: number[] = []

    const promise = runBoundedBatch([1, 2, 3], {
      concurrency: 1,
      delayMs: 100,
      onItem: async () => {
        timestamps.push(Date.now())
      },
      onProgress: () => {},
    })

    await vi.runAllTimersAsync()
    await promise

    expect(timestamps).toEqual([0, 100, 200])
    vi.useRealTimers()
  })

  it('does not delay when delayMs is 0', async () => {
    const start = Date.now()

    await runBoundedBatch([1, 2, 3], {
      concurrency: 1,
      delayMs: 0,
      onItem: async () => {},
      onProgress: () => {},
    })

    expect(Date.now() - start).toBeLessThan(50)
  })
})
