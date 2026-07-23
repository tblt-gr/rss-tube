import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { Category } from '@shared/schemas/category.schema'
import { generateSlug } from '@shared/slug'
import { useCategories, useReorderCategories, useSetCategoryMute } from '@/api/categories'
import { useChannels } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { Icon } from '@/components/ui/icon/Icon'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { Button } from '@/components/ui/button/Button'
import { useDragReorder } from '@/hooks/use-drag-reorder'
import { CreateCategoryDialog } from '@/features/settings/categories/dialogs/CreateCategoryDialog'
import { RenameCategoryDialog } from '@/features/settings/categories/dialogs/RenameCategoryDialog'
import { DeleteCategoryDialog } from '@/features/settings/categories/dialogs/DeleteCategoryDialog'
import { ManageCategoryChannelsDialog } from '@/features/settings/categories/dialogs/ManageCategoryChannelsDialog'
import { CategoriesListSkeleton } from '@/components/skeleton/settings/CategoriesListSkeleton'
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

  const handleCommit = useCallback(
    (fromIndex: number, toIndex: number) => {
      const reordered = [...sorted]
      const [moved] = reordered.splice(fromIndex, 1)
      reordered.splice(toIndex, 0, moved)
      reorder(
        { orderedIds: reordered.map((c) => c.id) },
        { onError: () => push(t('common.error'), 'error') },
      )
    },
    [sorted, reorder, push, t],
  )

  const { draggingId, getContainerProps, getItemProps, getHandleProps } = useDragReorder({
    items: sorted,
    getItemId: (category) => category.id,
    onCommit: handleCommit,
    dragPreviewClassName: styles.dragPreview,
  })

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

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.count}>
          {!isLoading && t('categoriesTab.count', { count: sorted.length })}
        </span>
        <Button
          icon="add-circle"
          aria-label={t('categoriesTab.createButton')}
          className={styles.addButton}
          onClick={() => openDialog('create')}
        >
          <span className={styles.addButtonLabel}>{t('categoriesTab.createButton')}</span>
        </Button>
      </div>

      {isLoading ? (
        <CategoriesListSkeleton />
      ) : sorted.length === 0 ? (
        <p className={styles.emptyState}>{t('categoriesTab.emptyState')}</p>
      ) : (
        <ul className={styles.list} role="list" {...getContainerProps()}>
          {sorted.map((category, index) => {
            const categoryChannels = channelsByCategoryId.get(category.id) ?? []
            const visibleChannels = categoryChannels.slice(0, maxChannelCount)
            const itemProps = getItemProps(index, category)
            const handleProps = getHandleProps(index, category)

            return (
              <li
                key={category.id}
                className={[
                  styles.row,
                  category.muted ? styles.mutedRow : '',
                  draggingId === category.id ? styles.dragging : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                {...itemProps}
              >
                <button
                  type="button"
                  className={styles.dragHandle}
                  aria-label={t('categoriesTab.dragHandleAriaLabel', { name: category.name })}
                  {...handleProps}
                >
                  <Icon name="drag-handle" aria-hidden />
                </button>
                <span className={styles.name}>
                  <Link
                    to={`/subscriptions/${generateSlug(category.name)}`}
                    className={styles.nameText}
                  >
                    {category.name}
                  </Link>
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
                    <span className={styles.channelAvatar}>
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
