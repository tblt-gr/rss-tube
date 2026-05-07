export function getDropIndex(fromIndex: number, targetIndex: number, placeAfter: boolean) {
  if (fromIndex < targetIndex) return placeAfter ? targetIndex : targetIndex - 1
  if (fromIndex > targetIndex) return placeAfter ? targetIndex + 1 : targetIndex
  return targetIndex
}

export function shouldDropAfter(fromIndex: number, targetIndex: number, rect: DOMRect, clientY: number) {
  if (rect.height > 0) return clientY > rect.top + rect.height / 2
  return fromIndex < targetIndex
}
