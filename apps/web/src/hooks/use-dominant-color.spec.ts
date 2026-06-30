import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { darkenDominantColor, useDominantColor } from '@/hooks/use-dominant-color'

const defaultColor = '20, 20, 20'

describe('darkenDominantColor', () => {
  it('keeps the dominant color hue while making it less bright', () => {
    expect(darkenDominantColor(200, 150, 100)).toBe('140, 105, 70')
  })
})

describe('useDominantColor', () => {
  const originalImage = globalThis.Image
  let imageInstances: Array<{
    src: string
    onload: (() => void) | null
    crossOrigin: string
  }> = []
  let latestDrawnSrc = ''
  let getContextSpy: { mockRestore: () => void }

  beforeEach(() => {
    imageInstances = []
    latestDrawnSrc = ''

    class MockImage {
      onload: (() => void) | null = null
      crossOrigin = ''
      private source = ''

      get src() {
        return this.source
      }

      set src(value: string) {
        this.source = value
        imageInstances.push(this)
      }
    }

    globalThis.Image = MockImage as unknown as typeof Image
    getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          drawImage: (image: { src: string }) => {
            latestDrawnSrc = image.src
          },
          getImageData: () => {
            const [r, g, b] =
              latestDrawnSrc === 'https://example.com/blue.jpg' ? [10, 20, 200] : [200, 100, 50]
            const data = new Uint8ClampedArray(10 * 10 * 4)
            for (let i = 0; i < data.length; i += 4) {
              data[i] = r
              data[i + 1] = g
              data[i + 2] = b
              data[i + 3] = 255
            }
            return { data }
          },
        }) as unknown as CanvasRenderingContext2D,
    )
  })

  afterEach(() => {
    globalThis.Image = originalImage
    getContextSpy.mockRestore()
  })

  it('resets to the default color when image URL is removed', () => {
    const { result, rerender } = renderHook(({ imageUrl }) => useDominantColor(imageUrl), {
      initialProps: { imageUrl: 'https://example.com/red.jpg' as string | undefined },
    })

    act(() => {
      imageInstances[0].onload?.()
    })
    expect(result.current).toBe('140, 70, 35')

    rerender({ imageUrl: undefined })

    expect(result.current).toBe(defaultColor)
  })

  it('ignores stale image loads after image URL changes', () => {
    const { result, rerender } = renderHook(({ imageUrl }) => useDominantColor(imageUrl), {
      initialProps: { imageUrl: 'https://example.com/red.jpg' },
    })

    rerender({ imageUrl: 'https://example.com/blue.jpg' })

    act(() => {
      imageInstances[1].onload?.()
    })
    expect(result.current).toBe('7, 14, 140')

    act(() => {
      imageInstances[0].onload?.()
    })
    expect(result.current).toBe('7, 14, 140')
  })
})
