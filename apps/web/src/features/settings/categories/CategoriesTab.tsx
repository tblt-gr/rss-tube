import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useCategories, useReorderCategories, useSetCategoryMute } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { Icon } from '@/components/ui/icon/Icon'
import { CreateCategoryDialog } from './dialogs/CreateCategoryDialog'
import { RenameCategoryDialog } from './dialogs/RenameCategoryDialog'
import { DeleteCategoryDialog } from './dialogs/DeleteCategoryDialog'
import { ManageCategoryChannelsDialog } from './dialogs/ManageCategoryChannelsDialog'
import styles from './CategoriesTab.module.css'

type ActiveDialog = 'create' | 'rename' | 'delete' | 'manageChannels' | null

export function CategoriesTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: categories = [], isLoading } = useCategories()
  const { mutate: reorder } = useReorderCategories()
  const { mutate: setMute } = useSetCategoryMute()

  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null)
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)

  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [dragOverId, setDragOverId] = useState<number | null>(null)
  const draggedIdRef = useRef<number | null>(null)

  const sorted = useMemo(
    () => [...categories].sort((a, b) => a.position - b.position),
    [categories],
  )

  const openDialog = (dialog: ActiveDialog, category?: Category) => {
    setSelectedCategory(category ?? null)
    setActiveDialog(dialog)
  }

  const closeDialog = () => {
    setActiveDialog(null)
    setSelectedCategory(null)
  }

  const handleToggleMute = (category: Category) => {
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
  }

  const handleMove = (id: number, direction: -1 | 1) => {
    const index = sorted.findIndex((c) => c.id === id)
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= sorted.length) return
    const reordered = [...sorted]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(newIndex, 0, moved)
    reorder(
      { orderedIds: reordered.map((c) => c.id) },
      { onError: () => push(t('common.error'), 'error') },
    )
  }

  const handleDragStart = (e: React.DragEvent, id: number) => {
    draggedIdRef.current = id
    setDraggingId(id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, id: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverId(id)
  }

  const handleDragLeave = () => {
    setDragOverId(null)
  }

  const handleDrop = (e: React.DragEvent, targetId: number) => {
    e.preventDefault()
    const sourceId = draggedIdRef.current
    if (sourceId === null || sourceId === targetId) {
      setDraggingId(null)
      setDragOverId(null)
      draggedIdRef.current = null
      return
    }

    const reordered = [...sorted]
    const sourceIndex = reordered.findIndex((c) => c.id === sourceId)
    const targetIndex = reordered.findIndex((c) => c.id === targetId)
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(targetIndex, 0, moved)

    reorder(
      { orderedIds: reordered.map((c) => c.id) },
      { onError: () => push(t('common.error'), 'error') },
    )

    setDraggingId(null)
    setDragOverId(null)
    draggedIdRef.current = null
  }

  const handleDragEnd = () => {
    setDraggingId(null)
    setDragOverId(null)
    draggedIdRef.current = null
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
        <span />
        <button type="button" className={styles.createButton} onClick={() => openDialog('create')}>
          {t('categoriesTab.createButton')}
        </button>
      </div>

      {sorted.length === 0 ? (
        <p className={styles.emptyState}>{t('categoriesTab.emptyState')}</p>
      ) : (
        <ul className={styles.list} role="list">
          {sorted.map((category) => (
            <li
              key={category.id}
              draggable
              className={[
                styles.row,
                category.muted ? styles.mutedRow : '',
                draggingId === category.id ? styles.dragging : '',
                dragOverId === category.id ? styles.dragOver : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onDragStart={(e) => handleDragStart(e, category.id)}
              onDragOver={(e) => handleDragOver(e, category.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, category.id)}
              onDragEnd={handleDragEnd}
            >
              <span
                className={styles.dragHandle}
                aria-label={t('categoriesTab.dragHandleAriaLabel', { name: category.name })}
              >
                <Icon name="drag-handle" aria-hidden />
              </span>
              <span className={styles.name}>{category.name}</span>
              <span className={styles.channelCount}>
                {t('categoriesTab.channelCount', { count: category.channelCount })}
              </span>
              <span className={styles.actions}>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => handleMove(category.id, -1)}
                  disabled={sorted.indexOf(category) === 0}
                  aria-label={t('categoriesTab.moveUpButton', { name: category.name })}
                >
                  <Icon name="chevron-up" aria-hidden />
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => handleMove(category.id, 1)}
                  disabled={sorted.indexOf(category) === sorted.length - 1}
                  aria-label={t('categoriesTab.moveDownButton', { name: category.name })}
                >
                  <Icon name="chevron-down" aria-hidden />
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => handleToggleMute(category)}
                  aria-label={
                    category.muted ? t('categoriesTab.unmuteButton') : t('categoriesTab.muteButton')
                  }
                >
                  <Icon name={category.muted ? 'notifications-off' : 'notifications'} aria-hidden />
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => openDialog('manageChannels', category)}
                  aria-label={t('categoriesTab.manageChannelsButton')}
                >
                  <Icon name="tune" aria-hidden />
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => openDialog('rename', category)}
                  aria-label={t('categoriesTab.renameButton')}
                >
                  <Icon name="edit" aria-hidden />
                </button>
                <button
                  type="button"
                  className={`${styles.actionButton} ${styles.deleteButton}`}
                  onClick={() => openDialog('delete', category)}
                  aria-label={t('categoriesTab.deleteButton')}
                >
                  <Icon name="delete" aria-hidden />
                </button>
              </span>
            </li>
          ))}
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
    </div>
  )
}
