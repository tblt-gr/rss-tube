import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cleanupDragPreviewImage,
  getDragSourceNumber,
  getDropIndex,
  getPreviewShift,
  REORDER_PREVIEW_DELAY_MS,
  setDragPreviewImage,
  shouldDropAfter,
} from '@/lib/drag-utils'

interface UseDragReorderOptions<T> {
  items: T[]
  /** Stable identity for an item, used to track drag origin and pending focus. */
  getItemId: (item: T) => number
  /**
   * Called once a reorder is confirmed, with indices in the rendered order of `items`.
   * Callers persisting a different order (e.g. PlaylistView stores positions reversed)
   * must map these indices themselves.
   */
  onCommit: (fromIndex: number, toIndex: number) => void
  dragPreviewClassName?: string
}

interface DropIndicator {
  index: number
  position: 'before' | 'after'
}

interface PreviewMove {
  fromIndex: number
  toIndex: number
}

interface ContainerProps {
  'data-dragging': string | undefined
  'data-suppress-reorder-transition': string | undefined
}

interface ItemProps {
  'data-reorder-item': 'true'
  'data-drag-origin': string | undefined
  'data-drop-position': 'before' | 'after' | undefined
  'data-preview-shift': 'up' | 'down' | undefined
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
}

interface HandleProps {
  draggable: true
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: (e: React.DragEvent) => void
  onKeyDown: (e: React.KeyboardEvent) => void
}

interface UseDragReorderResult<T> {
  draggingId: number | null
  justDroppedId: number | null
  dropIndicator: DropIndicator | null
  previewMove: PreviewMove | null
  suppressReorderTransition: boolean
  pendingFocusId: number | null
  clearPendingFocusId: () => void
  getContainerProps: () => ContainerProps
  getItemProps: (index: number, item: T) => ItemProps
  getHandleProps: (index: number, item: T) => HandleProps
}

export function useDragReorder<T>({
  items,
  getItemId,
  onCommit,
  dragPreviewClassName,
}: UseDragReorderOptions<T>): UseDragReorderResult<T> {
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [justDroppedId, setJustDroppedId] = useState<number | null>(null)
  const [dropIndicator, setDropIndicator] = useState<DropIndicator | null>(null)
  const [suppressReorderTransition, setSuppressReorderTransition] = useState(false)
  const [previewMove, setPreviewMove] = useState<PreviewMove | null>(null)
  const [pendingFocusId, setPendingFocusId] = useState<number | null>(null)

  const keyboardPreviewTimeoutRef = useRef<number | null>(null)
  const dragCleanupTimeoutRef = useRef<number | null>(null)
  const reorderTransitionTimeoutRef = useRef<number | null>(null)
  const dropTargetRef = useRef<{ sourceIndex: number; toIndex: number } | null>(null)
  const dragCommittedRef = useRef(false)

  useEffect(
    () => () => {
      if (keyboardPreviewTimeoutRef.current != null) {
        window.clearTimeout(keyboardPreviewTimeoutRef.current)
      }
      if (dragCleanupTimeoutRef.current != null) {
        window.clearTimeout(dragCleanupTimeoutRef.current)
      }
      if (reorderTransitionTimeoutRef.current != null) {
        window.clearTimeout(reorderTransitionTimeoutRef.current)
      }
      cleanupDragPreviewImage()
    },
    [],
  )

  const suppressTransitionBriefly = useCallback(() => {
    if (reorderTransitionTimeoutRef.current != null) {
      window.clearTimeout(reorderTransitionTimeoutRef.current)
    }
    setSuppressReorderTransition(true)
    reorderTransitionTimeoutRef.current = window.setTimeout(() => {
      setSuppressReorderTransition(false)
      reorderTransitionTimeoutRef.current = null
    }, 0)
  }, [])

  const commitPendingDrop = useCallback(() => {
    if (dragCommittedRef.current) return false
    const pendingDrop = dropTargetRef.current
    if (!pendingDrop) return false
    dragCommittedRef.current = true
    dropTargetRef.current = null
    setDraggingIndex(null)
    setDraggingId(null)
    setDropIndicator(null)
    setPreviewMove(null)
    suppressTransitionBriefly()
    onCommit(pendingDrop.sourceIndex, pendingDrop.toIndex)
    return true
  }, [onCommit, suppressTransitionBriefly])

  const getContainerProps = useCallback(
    (): ContainerProps => ({
      'data-dragging': draggingId != null ? 'true' : undefined,
      'data-suppress-reorder-transition': suppressReorderTransition ? 'true' : undefined,
    }),
    [draggingId, suppressReorderTransition],
  )

  const getItemProps = useCallback(
    (index: number, item: T): ItemProps => {
      const itemId = getItemId(item)
      return {
        'data-reorder-item': 'true',
        'data-drag-origin': draggingId === itemId ? 'true' : undefined,
        'data-drop-position': dropIndicator?.index === index ? dropIndicator.position : undefined,
        'data-preview-shift': previewMove
          ? (getPreviewShift(previewMove.fromIndex, previewMove.toIndex, index) ?? undefined)
          : undefined,
        onDragOver: (e: React.DragEvent) => {
          e.preventDefault()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
          if (draggingIndex == null) return
          if (draggingIndex === index) {
            dropTargetRef.current = null
            setDropIndicator(null)
            setPreviewMove(null)
            return
          }
          const placeAfter = shouldDropAfter(
            draggingIndex,
            index,
            e.currentTarget.getBoundingClientRect(),
            e.clientY,
          )
          const nextIndex = getDropIndex(draggingIndex, index, placeAfter)
          dropTargetRef.current = { sourceIndex: draggingIndex, toIndex: nextIndex }
          setDropIndicator({ index, position: placeAfter ? 'after' : 'before' })
          setPreviewMove({ fromIndex: draggingIndex, toIndex: nextIndex })
        },
        onDrop: (e: React.DragEvent) => {
          e.preventDefault()
          const sourceIndex = getDragSourceNumber(e.dataTransfer, draggingIndex)
          if (sourceIndex == null) return
          const pendingDrop =
            dropTargetRef.current?.sourceIndex === sourceIndex ? dropTargetRef.current : null
          if (pendingDrop) {
            commitPendingDrop()
            return
          }
          if (!pendingDrop && sourceIndex === index) return
          if (dragCleanupTimeoutRef.current != null) {
            window.clearTimeout(dragCleanupTimeoutRef.current)
            dragCleanupTimeoutRef.current = null
          }
          const toIndex = getDropIndex(
            sourceIndex,
            index,
            shouldDropAfter(sourceIndex, index, e.currentTarget.getBoundingClientRect(), e.clientY),
          )
          dragCommittedRef.current = true
          setDraggingIndex(null)
          setDraggingId(null)
          setDropIndicator(null)
          setPreviewMove(null)
          dropTargetRef.current = null
          suppressTransitionBriefly()
          onCommit(sourceIndex, toIndex)
        },
      }
    },
    [
      draggingId,
      draggingIndex,
      dropIndicator,
      previewMove,
      getItemId,
      commitPendingDrop,
      suppressTransitionBriefly,
      onCommit,
    ],
  )

  const getHandleProps = useCallback(
    (index: number, item: T): HandleProps => {
      const itemId = getItemId(item)
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.stopPropagation()
          if (dragCleanupTimeoutRef.current != null) {
            window.clearTimeout(dragCleanupTimeoutRef.current)
            dragCleanupTimeoutRef.current = null
          }
          dropTargetRef.current = null
          dragCommittedRef.current = false
          setJustDroppedId(null)
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', String(index))
            setDragPreviewImage(
              e.currentTarget as HTMLElement,
              e.dataTransfer,
              e.clientX,
              e.clientY,
              dragPreviewClassName,
            )
          }
          setDraggingIndex(index)
          setDraggingId(itemId)
        },
        onDragEnd: (e: React.DragEvent) => {
          e.stopPropagation()
          cleanupDragPreviewImage()
          commitPendingDrop()
          dragCleanupTimeoutRef.current = window.setTimeout(() => {
            setJustDroppedId(itemId)
            setDraggingIndex(null)
            setDraggingId(null)
            setDropIndicator(null)
            setPreviewMove(null)
            dropTargetRef.current = null
            setTimeout(() => setJustDroppedId(null), 300)
            dragCleanupTimeoutRef.current = null
          }, 0)
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'ArrowUp' && index > 0) {
            e.preventDefault()
            if (keyboardPreviewTimeoutRef.current != null) {
              window.clearTimeout(keyboardPreviewTimeoutRef.current)
            }
            setPreviewMove({ fromIndex: index, toIndex: index - 1 })
            keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
              suppressTransitionBriefly()
              onCommit(index, index - 1)
              setPendingFocusId(itemId)
              setPreviewMove(null)
              keyboardPreviewTimeoutRef.current = null
            }, REORDER_PREVIEW_DELAY_MS)
          }
          if (e.key === 'ArrowDown' && index < items.length - 1) {
            e.preventDefault()
            if (keyboardPreviewTimeoutRef.current != null) {
              window.clearTimeout(keyboardPreviewTimeoutRef.current)
            }
            setPreviewMove({ fromIndex: index, toIndex: index + 1 })
            keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
              suppressTransitionBriefly()
              onCommit(index, index + 1)
              setPendingFocusId(itemId)
              setPreviewMove(null)
              keyboardPreviewTimeoutRef.current = null
            }, REORDER_PREVIEW_DELAY_MS)
          }
        },
      }
    },
    [
      getItemId,
      items.length,
      dragPreviewClassName,
      commitPendingDrop,
      suppressTransitionBriefly,
      onCommit,
    ],
  )

  return {
    draggingId,
    justDroppedId,
    dropIndicator,
    previewMove,
    suppressReorderTransition,
    pendingFocusId,
    clearPendingFocusId: () => setPendingFocusId(null),
    getContainerProps,
    getItemProps,
    getHandleProps,
  }
}