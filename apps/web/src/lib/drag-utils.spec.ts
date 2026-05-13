import { describe, expect, it, vi } from 'vitest'
import { setDragPreviewImage, shouldDropAfter } from './drag-utils'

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

    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(item, 24, 27)
    item.remove()
  })
})
