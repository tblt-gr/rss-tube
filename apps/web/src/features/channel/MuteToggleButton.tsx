import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useUpdateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { IconButton } from '@/components/ui/icon-button/IconButton'

interface MuteToggleButtonProps {
  channel: Channel
  className?: string
}

export function MuteToggleButton({ channel, className }: MuteToggleButtonProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { mutate: updateChannel } = useUpdateChannel()

  const handleToggleMute = useCallback(() => {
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
  }, [channel, updateChannel, push, t])

  return (
    <IconButton
      className={className}
      icon={channel.muted ? 'notifications-off' : 'notifications'}
      label={channel.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton')}
      title={channel.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton')}
      onClick={handleToggleMute}
    />
  )
}
