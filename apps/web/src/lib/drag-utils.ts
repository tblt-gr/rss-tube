export const REORDER_PREVIEW_DELAY_MS = 120

export function getDropIndex(fromIndex: number, targetIndex: number, placeAfter: boolean) {
  if (fromIndex < targetIndex) return placeAfter ? targetIndex : targetIndex - 1
  if (fromIndex > targetIndex) return placeAfter ? targetIndex + 1 : targetIndex
  return targetIndex
}

export function shouldDropAfter(
  fromIndex: number,
  targetIndex: number,
  rect: DOMRect,
  clientY: number,
) {
  void rect
  void clientY
  return fromIndex < targetIndex
}

export function getDragSourceNumber(
  dataTransfer: Partial<Pick<DataTransfer, 'getData'>> | null | undefined,
  fallback: number | null,
) {
  const value = dataTransfer?.getData?.('text/plain') ?? ''
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function getPreviewShift(fromIndex: number, toIndex: number, index: number) {
  if (fromIndex < toIndex && index > fromIndex && index <= toIndex) return 'up'
  if (fromIndex > toIndex && index >= toIndex && index < fromIndex) return 'down'
  return null
}

export function setDragPreviewImage(
  handle: HTMLElement,
  dataTransfer: Pick<DataTransfer, 'setDragImage'> | null,
  clientX = 0,
  clientY = 0,
) {
  if (!dataTransfer) return
  const item = handle.closest<HTMLElement>('[data-reorder-item="true"]')
  if (!item) return
  const rect = item.getBoundingClientRect()
  const offsetX = rect.width > 0 ? clientX - rect.left : 0
  const offsetY = rect.height > 0 ? clientY - rect.top : 0
  dataTransfer.setDragImage(item, offsetX, offsetY)
}
