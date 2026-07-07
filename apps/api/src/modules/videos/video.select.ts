import { Prisma } from '@prisma/client'

export const CHANNEL_SUMMARY_SELECT = {
  name: true,
  youtubeId: true,
  avatarUrl: true,
} satisfies Prisma.ChannelSelect
