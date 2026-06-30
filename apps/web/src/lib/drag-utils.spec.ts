import { cleanupDragPreviewImage, setDragPreviewImage, shouldDropAfter } from '@/lib/drag-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanupDragPreviewImage()
  document.body.innerHTML = ''
})

describe('shouldDropAfter', () => {
  it('treats the full target item as after when moving downward', () => {
    const rect = {
      top: 100,
      height: 80,
    } as DOMRect

    expect(shouldDropAfter(0, 2, rect, 101)).toBe(true)
    expect(shouldDropAfter(0, 2, rect, 179)).toBe(true)
  })

  it('treats the full target item as before when moving upward', () => {
    const rect = {
      top: 100,
      height: 80,
    } as DOMRect

    expect(shouldDropAfter(2, 0, rect, 101)).toBe(false)
    expect(shouldDropAfter(2, 0, rect, 179)).toBe(false)
  })
})

describe('setDragPreviewImage', () => {
  it('keeps the cursor hotspot aligned with the grabbed handle position', () => {
    const item = document.createElement('div')
    item.setAttribute('data-reorder-item', 'true')
    item.textContent = 'Row'
    const handle = document.createElement('button')
    item.append(handle)
    document.body.append(item)

    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 120,
      height: 40,
      right: 130,
      bottom: 60,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    })

    const dataTransfer = {
      setDragImage: vi.fn(),
    }

    setDragPreviewImage(handle, dataTransfer, 34, 47)

    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    expect(preview).not.toBe(item)
    expect(preview).toHaveTextContent('Row')
    expect(preview.parentElement).toBe(document.body)
    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(preview, 24, 27)
  })

  it('applies an optional class to the detached drag preview element', () => {
    const item = document.createElement('div')
    item.setAttribute('data-reorder-item', 'true')
    const handle = document.createElement('button')
    item.append(handle)
    document.body.append(item)

    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 120,
      height: 40,
      right: 130,
      bottom: 60,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    })

    const dataTransfer = {
      setDragImage: vi.fn(),
    }

    setDragPreviewImage(handle, dataTransfer, 34, 47, 'dragPreview')

    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    expect(preview.classList.contains('dragPreview')).toBe(true)
  })

  it('cleans up the detached drag preview element', () => {
    const item = document.createElement('div')
    item.setAttribute('data-reorder-item', 'true')
    const handle = document.createElement('button')
    item.append(handle)
    document.body.append(item)

    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 120,
      height: 40,
      right: 130,
      bottom: 60,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    })

    const dataTransfer = {
      setDragImage: vi.fn(),
    }

    setDragPreviewImage(handle, dataTransfer, 34, 47)
    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    cleanupDragPreviewImage()

    expect(preview.isConnected).toBe(false)
  })
})
