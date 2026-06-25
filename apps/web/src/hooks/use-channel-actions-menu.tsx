import { useMemo } from 'react'
import type { TFunction } from 'i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useRefreshChannelMetadata, useUpdateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { Icon } from '@/components/ui/icon/Icon'
import type { ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'

export interface ChannelActionsMenuKeys {
  filtersButton: string
  muteButton: string
  unmuteButton: string
  refreshMetadataButton: string
  refreshMetadataLoading: string
  refreshMetadataSuccess: string
  refreshMetadataError: string
  editButton: string
  deleteButton: string
}

interface UseChannelActionsMenuOptions {
  channel: Channel | null
  t: TFunction
  keys: ChannelActionsMenuKeys
  onFilters: () => void
  onEdit: (channel: Channel) => void
  onDelete: (channel: Channel) => void
  extraEntries?: ContextMenuEntry[]
}

export function useChannelActionsMenu({
  channel,
  t,
  keys,
  onFilters,
  onEdit,
  onDelete,
  extraEntries = [],
}: UseChannelActionsMenuOptions): ContextMenuEntry[] {
  const push = useToastStore((s) => s.push)
  const { mutate: updateChannel } = useUpdateChannel()
  const { mutate: refreshChannelMetadata, isPending: isRefreshingMetadata } =
    useRefreshChannelMetadata()

  return useMemo<ContextMenuEntry[]>(() => {
    if (!channel) return []

    const handleToggleMute = () => {
      const nextMuted = !channel.muted
      updateChannel(
        { id: channel.id, muted: nextMuted },
        {
          onSuccess: (data) => {
            push(
              nextMuted
                ? t('toast.channelMuted', { name: data.name })
                : t('toast.channelUnmuted', { name: data.name }),
            )
          },
        },
      )
    }

    const handleRefreshMetadata = () => {
      refreshChannelMetadata(channel.id, {
        onSuccess: () => push(t(keys.refreshMetadataSuccess)),
        onError: () => push(t(keys.refreshMetadataError), 'error'),
      })
    }

    return [
      ...extraEntries,
      {
        icon: <Icon name="tune" aria-hidden />,
        label: t(keys.filtersButton),
        onClick: onFilters,
      },
      {
        icon: <Icon name={channel.muted ? 'notifications-off' : 'notifications'} aria-hidden />,
        label: channel.muted ? t(keys.unmuteButton) : t(keys.muteButton),
        onClick: handleToggleMute,
      },
      {
        icon: <Icon name="refresh" spinning={isRefreshingMetadata} aria-hidden />,
        label: isRefreshingMetadata ? t(keys.refreshMetadataLoading) : t(keys.refreshMetadataButton),
        onClick: handleRefreshMetadata,
        disabled: isRefreshingMetadata,
      },
      {
        icon: <Icon name="edit" aria-hidden />,
        label: t(keys.editButton),
        onClick: () => onEdit(channel),
      },
      { separator: true as const },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t(keys.deleteButton),
        tone: 'danger',
        onClick: () => onDelete(channel),
      },
    ]
  }, [
    channel,
    extraEntries,
    isRefreshingMetadata,
    keys,
    onDelete,
    onEdit,
    onFilters,
    push,
    refreshChannelMetadata,
    t,
    updateChannel,
  ])
}
