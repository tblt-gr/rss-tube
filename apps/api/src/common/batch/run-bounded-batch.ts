import pLimit from 'p-limit'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export interface RunBoundedBatchOptions<T> {
  concurrency: number
  delayMs: number
  isCancelled?: () => boolean
  onItem: (item: T, index: number) => Promise<void>
  onProgress: (processed: number, total: number, item: T) => void
}

export async function runBoundedBatch<T>(
  items: T[],
  { concurrency, delayMs, isCancelled, onItem, onProgress }: RunBoundedBatchOptions<T>,
): Promise<void> {
  const limit = pLimit(concurrency)
  const total = items.length
  let processed = 0

  await Promise.all(
    items.map((item, index) =>
      limit(async () => {
        if (isCancelled?.()) return

        try {
          await onItem(item, index)
        } finally {
          processed++
          onProgress(processed, total, item)
        }

        if (delayMs > 0 && index < items.length - 1) {
          await sleep(delayMs)
        }
      }),
    ),
  )
}
