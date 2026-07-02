import { useTranslation } from 'react-i18next'
import { useChannels, useCreateChannel } from '@/api/channels'
import { Button } from '@/components/ui/button/Button'
import { MuteToggleButton } from '@/features/channel/MuteToggleButton'
import { useToastStore } from '@/stores/toast-store'

interface ChannelSubscriptionButtonProps {
  channelYoutubeId: string
}

export function ChannelSubscriptionButton({ channelYoutubeId }: ChannelSubscriptionButtonProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: channels = [], isLoading } = useChannels()
  const { mutate: createChannel, isPending } = useCreateChannel()

  const subscribedChannel = channels.find((c) => c.youtubeChannelId === channelYoutubeId)
  if (isLoading) return null
  if (subscribedChannel) return <MuteToggleButton channel={subscribedChannel} />

  const handleSubscribe = () => {
    createChannel(
      { input: channelYoutubeId, categoryIds: [] },
      {
        onSuccess: (data) => push(t('toast.channelAdded', { name: data.name })),
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return (
    <Button variant="primary" onClick={handleSubscribe} disabled={isPending}>
      {t('player.subscribe')}
    </Button>
  )
}
