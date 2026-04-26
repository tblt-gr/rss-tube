import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannels, useUpdateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { AddChannelDialog } from '@/features/feed/add-channel-dialog/AddChannelDialog'
import { Icon } from '@/components/ui/icon/Icon'
import { EditChannelDialog } from './dialogs/EditChannelDialog'
import { DeleteChannelDialog } from './dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from './dialogs/ChannelFiltersDialog'
import styles from './ChannelsTab.module.css'

export function ChannelsTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: channels = [], isLoading } = useChannels()
  const { mutate: updateChannel } = useUpdateChannel()
  const [addingChannel, setAddingChannel] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersChannelId, setFiltersChannelId] = useState<number | null>(null)
  const filtersChannel = filtersChannelId !== null
    ? (channels.find((c) => c.id === filtersChannelId) ?? null)
    : null

  const handleToggleMute = (channel: Channel) => {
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

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span />
        <button
          type="button"
          className={styles.createButton}
          onClick={() => setAddingChannel(true)}
        >
          {t('channelsTab.addButton')}
        </button>
      </div>

      {isLoading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : channels.length === 0 ? (
        <p className={styles.emptyState}>{t('channelsTab.emptyState')}</p>
      ) : (
      <ul className={styles.list} role="list">
        {channels.map((channel) => (
          <li key={channel.id} className={`${styles.row}${channel.muted ? ` ${styles.muted}` : ''}`}>
            <span className={styles.avatar} aria-hidden>
              {channel.avatarUrl?.startsWith('https://') ? (
                <img
                  src={channel.avatarUrl}
                  alt={channel.name}
                  className={styles.avatarImg}
                />
              ) : (
                <span className={styles.avatarInitial}>
                  {channel.name.charAt(0).toUpperCase()}
                </span>
              )}
            </span>
            <span className={styles.name}>
              {channel.name}
              {channel.muted && (
                <span className={styles.mutedBadge}>{t('channelsTab.mutedBadge')}</span>
              )}
            </span>
            <span className={styles.actions}>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => handleToggleMute(channel)}
                aria-label={
                  channel.muted
                    ? t('channelsTab.unmuteButton')
                    : t('channelsTab.muteButton')
                }
              >
                <Icon name={channel.muted ? 'notifications-off' : 'notifications'} aria-hidden />
              </button>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setFiltersChannelId(channel.id)}
                aria-label={t('channelsTab.filtersButton')}
              >
                <Icon name="tune" aria-hidden />
              </button>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setEditingChannel(channel)}
                aria-label={t('channelsTab.editButton')}
              >
                <Icon name="edit" aria-hidden />
              </button>
              <button
                type="button"
                className={`${styles.actionButton} ${styles.deleteButton}`}
                onClick={() => setDeletingChannel(channel)}
                aria-label={t('channelsTab.deleteButton')}
              >
                <Icon name="delete" aria-hidden />
              </button>
            </span>
          </li>
        ))}
      </ul>
      )}

      {addingChannel && <AddChannelDialog onClose={() => setAddingChannel(false)} />}
      {filtersChannel && (
        <ChannelFiltersDialog channel={filtersChannel} onClose={() => setFiltersChannelId(null)} />
      )}
      {editingChannel && (
        <EditChannelDialog channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}
      {deletingChannel && (
        <DeleteChannelDialog
          channel={deletingChannel}
          onClose={() => setDeletingChannel(null)}
        />
      )}
    </div>
  )
}
