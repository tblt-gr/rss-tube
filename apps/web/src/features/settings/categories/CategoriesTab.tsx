import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useCategories, useReorderCategories, useSetCategoryMute } from '@/api/categories'
import { useChannels } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { Icon } from '@/components/ui/icon/Icon'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { Button } from '@/components/ui/button/Button'
import {
  cleanupDragPreviewImage,
  getDragSourceNumber,
  getDropIndex,
  getPreviewShift,
  REORDER_PREVIEW_DELAY_MS,
  setDragPreviewImage,
  shouldDropAfter,
} from '@/lib/drag-utils'
import { CreateCategoryDialog } from './dialogs/CreateCategoryDialog'
import { RenameCategoryDialog } from './dialogs/RenameCategoryDialog'
import { DeleteCategoryDialog } from './dialogs/DeleteCategoryDialog'
import { ManageCategoryChannelsDialog } from './dialogs/ManageCategoryChannelsDialog'
import styles from './CategoriesTab.module.css'

type ActiveDialog = 'create' | 'rename' | 'delete' | 'manageChannels' | null

export function CategoriesTab() {
  const maxChannelCount = 10
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: categories = [], isLoading } = useCategories()
  const { data: channels = [] } = useChannels()
  const { mutate: reorder } = useReorderCategories()
  const { mutate: setMute } = useSetCategoryMute()

  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null)
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
  const actionsMenu = useContextMenuState<Category>()
  const actionsCategory = actionsMenu.data

  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [dropIndicator, setDropIndicator] = useState<{
    index: number
    position: 'before' | 'after'
  } | null>(null)
  const [suppressReorderTransition, setSuppressReorderTransition] = useState(false)
  const [previewMove, setPreviewMove] = useState<{
    fromIndex: number
    toIndex: number
  } | null>(null)
  const draggedIdRef = useRef<number | null>(null)
  const keyboardPreviewTimeoutRef = useRef<number | null>(null)
  const dragCleanupTimeoutRef = useRef<number | null>(null)
  const reorderTransitionTimeoutRef = useRef<number | null>(null)
  const dropTargetRef = useRef<{
    sourceId: number
    toIndex: number
  } | null>(null)
  const dragCommittedRef = useRef(false)

  const sorted = useMemo(
    () => [...categories].sort((a, b) => a.position - b.position),
    [categories],
  )

  const channelsByCategoryId = useMemo(() => {
    const grouped = new Map<number, typeof channels>()
    channels.forEach((channel) => {
      channel.categoryIds.forEach((cid) => {
        grouped.set(cid, [...(grouped.get(cid) ?? []), channel])
      })
    })
    return grouped
  }, [channels])

  const openDialog = useCallback((dialog: ActiveDialog, category?: Category) => {
    setSelectedCategory(category ?? null)
    setActiveDialog(dialog)
  }, [])

  const closeDialog = useCallback(() => {
    setActiveDialog(null)
    setSelectedCategory(null)
  }, [])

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

  const handleToggleMute = useCallback(
    (category: Category) => {
      const nextMuted = !category.muted
      setMute(
        { id: category.id, muted: nextMuted },
        {
          onSuccess: (data) => {
            push(
              nextMuted
                ? t('toast.categoryMuted', { name: data.name })
                : t('toast.categoryUnmuted', { name: data.name }),
            )
          },
          onError: () => push(t('common.error'), 'error'),
        },
      )
    },
    [push, setMute, t],
  )

  const actionMenuItems = useMemo<ContextMenuEntry[]>(() => {
    if (!actionsCategory) return []

    return [
      {
        icon: (
          <Icon name={actionsCategory.muted ? 'notifications-off' : 'notifications'} aria-hidden />
        ),
        label: actionsCategory.muted
          ? t('categoriesTab.unmuteButton')
          : t('categoriesTab.muteButton'),
        onClick: () => handleToggleMute(actionsCategory),
      },
      {
        icon: <Icon name="tune" aria-hidden />,
        label: t('categoriesTab.manageChannelsButton'),
        onClick: () => openDialog('manageChannels', actionsCategory),
      },
      {
        icon: <Icon name="edit" aria-hidden />,
        label: t('categoriesTab.renameButton'),
        onClick: () => openDialog('rename', actionsCategory),
      },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('categoriesTab.deleteButton'),
        tone: 'danger',
        onClick: () => openDialog('delete', actionsCategory),
      },
    ]
  }, [actionsCategory, handleToggleMute, openDialog, t])

  const handleMove = (id: number, direction: -1 | 1) => {
    const index = sorted.findIndex((c) => c.id === id)
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= sorted.length) return
    if (keyboardPreviewTimeoutRef.current != null) {
      window.clearTimeout(keyboardPreviewTimeoutRef.current)
    }
    setPreviewMove({ fromIndex: index, toIndex: newIndex })
    keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
      if (reorderTransitionTimeoutRef.current != null) {
        window.clearTimeout(reorderTransitionTimeoutRef.current)
      }
      setSuppressReorderTransition(true)
      const reordered = [...sorted]
      const [moved] = reordered.splice(index, 1)
      reordered.splice(newIndex, 0, moved)
      reorder(
        { orderedIds: reordered.map((c) => c.id) },
        { onError: () => push(t('common.error'), 'error') },
      )
      setPreviewMove(null)
      keyboardPreviewTimeoutRef.current = null
      reorderTransitionTimeoutRef.current = window.setTimeout(() => {
        setSuppressReorderTransition(false)
        reorderTransitionTimeoutRef.current = null
      }, 0)
    }, REORDER_PREVIEW_DELAY_MS)
  }

  const handleDragStart = (e: React.DragEvent, id: number) => {
    if (dragCleanupTimeoutRef.current != null) {
      window.clearTimeout(dragCleanupTimeoutRef.current)
      dragCleanupTimeoutRef.current = null
    }
    draggedIdRef.current = id
    dropTargetRef.current = null
    dragCommittedRef.current = false
    setDraggingId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
    setDragPreviewImage(
      e.currentTarget as HTMLElement,
      e.dataTransfer,
      e.clientX,
      e.clientY,
      styles.dragPreview,
    )
  }

  const handleDragOver = (e: React.DragEvent, id: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const sourceId = draggedIdRef.current
    if (sourceId == null) return
    if (sourceId === id) {
      dropTargetRef.current = null
      setDropIndicator(null)
      setPreviewMove(null)
      return
    }
    const sourceIndex = sorted.findIndex((category) => category.id === sourceId)
    const targetIndex = sorted.findIndex((category) => category.id === id)
    const placeAfter = shouldDropAfter(
      sourceIndex,
      targetIndex,
      e.currentTarget.getBoundingClientRect(),
      e.clientY,
    )
    const nextIndex = getDropIndex(sourceIndex, targetIndex, placeAfter)
    setDropIndicator({
      index: targetIndex,
      position: placeAfter ? 'after' : 'before',
    })
    setPreviewMove({
      fromIndex: sourceIndex,
      toIndex: nextIndex,
    })
    dropTargetRef.current = {
      sourceId,
      toIndex: nextIndex,
    }
  }

  const commitPendingDrop = () => {
    if (dragCommittedRef.current) return false
    const pendingDrop = dropTargetRef.current
    if (!pendingDrop) return false
    if (reorderTransitionTimeoutRef.current != null) {
      window.clearTimeout(reorderTransitionTimeoutRef.current)
    }
    setSuppressReorderTransition(true)
    const reordered = [...sorted]
    const sourceIndex = reordered.findIndex((c) => c.id === pendingDrop.sourceId)
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(pendingDrop.toIndex, 0, moved)
    reorder(
      { orderedIds: reordered.map((c) => c.id) },
      { onError: () => push(t('common.error'), 'error') },
    )
    dragCommittedRef.current = true
    setDraggingId(null)
    setDropIndicator(null)
    setPreviewMove(null)
    draggedIdRef.current = null
    dropTargetRef.current = null
    reorderTransitionTimeoutRef.current = window.setTimeout(() => {
      setSuppressReorderTransition(false)
      reorderTransitionTimeoutRef.current = null
    }, 0)
    return true
  }

  const handleDrop = (e: React.DragEvent, targetId: number) => {
    e.preventDefault()
    if (dragCleanupTimeoutRef.current != null) {
      window.clearTimeout(dragCleanupTimeoutRef.current)
      dragCleanupTimeoutRef.current = null
    }
    const sourceId = getDragSourceNumber(e.dataTransfer, draggedIdRef.current)
    const pendingDrop = dropTargetRef.current?.sourceId === sourceId ? dropTargetRef.current : null
    if (pendingDrop) {
      commitPendingDrop()
      return
    }
    if (sourceId === null || (!pendingDrop && sourceId === targetId)) {
      setDraggingId(null)
      setDropIndicator(null)
      setPreviewMove(null)
      draggedIdRef.current = null
      dropTargetRef.current = null
      return
    }

    const reordered = [...sorted]
    if (reorderTransitionTimeoutRef.current != null) {
      window.clearTimeout(reorderTransitionTimeoutRef.current)
    }
    setSuppressReorderTransition(true)
    const sourceIndex = reordered.findIndex((c) => c.id === sourceId)
    const targetIndex = reordered.findIndex((c) => c.id === targetId)
    const nextIndex = getDropIndex(
      sourceIndex,
      targetIndex,
      shouldDropAfter(sourceIndex, targetIndex, e.currentTarget.getBoundingClientRect(), e.clientY),
    )
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(nextIndex, 0, moved)

    reorder(
      { orderedIds: reordered.map((c) => c.id) },
      { onError: () => push(t('common.error'), 'error') },
    )

    dragCommittedRef.current = true
    setDraggingId(null)
    setDropIndicator(null)
    setPreviewMove(null)
    draggedIdRef.current = null
    dropTargetRef.current = null
    reorderTransitionTimeoutRef.current = window.setTimeout(() => {
      setSuppressReorderTransition(false)
      reorderTransitionTimeoutRef.current = null
    }, 0)
  }

  const handleDragEnd = () => {
    cleanupDragPreviewImage()
    commitPendingDrop()
    dragCleanupTimeoutRef.current = window.setTimeout(() => {
      setDraggingId(null)
      setDropIndicator(null)
      setPreviewMove(null)
      draggedIdRef.current = null
      dropTargetRef.current = null
      dragCleanupTimeoutRef.current = null
    }, 0)
  }

  if (isLoading) {
    return (
      <div className={styles.container}>
        <p className={styles.emptyState}>{t('common.loading')}</p>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.count}>{t('categoriesTab.count', { count: sorted.length })}</span>
        <Button type="button" onClick={() => openDialog('create')}>
          <Icon name="add-circle" aria-hidden />
          {t('categoriesTab.createButton')}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <p className={styles.emptyState}>{t('categoriesTab.emptyState')}</p>
      ) : (
        <ul
          className={styles.list}
          role="list"
          data-suppress-reorder-transition={suppressReorderTransition ? 'true' : undefined}
        >
          {sorted.map((category, index) => {
            const categoryChannels = channelsByCategoryId.get(category.id) ?? []
            const visibleChannels = categoryChannels.slice(0, maxChannelCount)

            return (
              <li
                key={category.id}
                data-reorder-item="true"
                data-drag-origin={draggingId === category.id ? 'true' : undefined}
                data-drop-position={
                  dropIndicator?.index === index ? dropIndicator.position : undefined
                }
                data-preview-shift={
                  previewMove
                    ? (getPreviewShift(previewMove.fromIndex, previewMove.toIndex, index) ??
                      undefined)
                    : undefined
                }
                className={[
                  styles.row,
                  category.muted ? styles.mutedRow : '',
                  draggingId === category.id ? styles.dragging : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onDragOver={(e) => handleDragOver(e, category.id)}
                onDrop={(e) => handleDrop(e, category.id)}
              >
                <button
                  type="button"
                  className={styles.dragHandle}
                  aria-label={t('categoriesTab.dragHandleAriaLabel', { name: category.name })}
                  draggable
                  onDragStart={(e) => handleDragStart(e, category.id)}
                  onDragEnd={handleDragEnd}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp') {
                      e.preventDefault()
                      handleMove(category.id, -1)
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault()
                      handleMove(category.id, 1)
                    }
                  }}
                >
                  <Icon name="drag-handle" aria-hidden />
                </button>
                <span className={styles.name}>
                  <span className={styles.nameText}>{category.name}</span>
                  {category.channelCount > 0 && (
                    <span className={styles.channelCountLabel}>({category.channelCount})</span>
                  )}
                </span>
                <span className={styles.channelAvatars}>
                  {visibleChannels.map((channel) => (
                    <ChannelAvatar
                      key={channel.id}
                      name={channel.name}
                      avatarUrl={channel.avatarUrl}
                      alt={channel.name}
                      className={styles.channelAvatar}
                    />
                  ))}
                  {category.channelCount > maxChannelCount && (
                    <span className={styles.channelCountAvatar}>
                      +{category.channelCount - maxChannelCount}
                    </span>
                  )}
                </span>
                <span className={styles.actions}>
                  <IconButton
                    icon="more-vert"
                    label={t('common.moreOptions')}
                    aria-haspopup="menu"
                    aria-expanded={actionsCategory?.id === category.id}
                    onClick={(e) => actionsMenu.open(e.currentTarget, category)}
                  />
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {activeDialog === 'create' && <CreateCategoryDialog onClose={closeDialog} />}
      {activeDialog === 'rename' && selectedCategory && (
        <RenameCategoryDialog category={selectedCategory} onClose={closeDialog} />
      )}
      {activeDialog === 'delete' && selectedCategory && (
        <DeleteCategoryDialog category={selectedCategory} onClose={closeDialog} />
      )}
      {activeDialog === 'manageChannels' && selectedCategory && (
        <ManageCategoryChannelsDialog category={selectedCategory} onClose={closeDialog} />
      )}
      {actionsMenu.anchor && actionsCategory && (
        <ContextMenu
          anchor={actionsMenu.anchor}
          items={actionMenuItems}
          onClose={actionsMenu.close}
          label={t('categoriesTab.actionsMenuLabel', { name: actionsCategory.name })}
          placement="bottom-end"
        />
      )}
    </div>
  )
}
