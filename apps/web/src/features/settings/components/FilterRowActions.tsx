import { useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'

interface FilterRowActionsProps {
  onEdit: () => void
  onDelete: () => void
  editLabel: string
  deleteLabel: string
  menuLabel: string
}

export function FilterRowActions({
  onEdit,
  onDelete,
  editLabel,
  deleteLabel,
  menuLabel,
}: FilterRowActionsProps) {
  const { t } = useTranslation()
  const menu = useContextMenuState<true>()
  const menuId = useId()

  const items = useMemo<ContextMenuEntry[]>(
    () => [
      {
        icon: <Icon name="edit" aria-hidden />,
        label: editLabel,
        onClick: onEdit,
      },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: deleteLabel,
        tone: 'danger',
        onClick: onDelete,
      },
    ],
    [editLabel, deleteLabel, onEdit, onDelete],
  )

  return (
    <>
      <IconButton
        icon="more-vert"
        label={t('common.moreOptions')}
        aria-haspopup="menu"
        aria-expanded={menu.isOpen}
        aria-controls={menu.isOpen ? menuId : undefined}
        onClick={(e) => menu.open(e.currentTarget, true)}
      />
      {menu.anchor && (
        <ContextMenu
          id={menuId}
          anchor={menu.anchor}
          items={items}
          onClose={menu.close}
          label={menuLabel}
          placement="bottom-end"
        />
      )}
    </>
  )
}
