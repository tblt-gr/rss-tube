import { Prisma } from '@prisma/client'

export const CHANNEL_SUMMARY_SELECT = {
  name: true,
  youtubeId: true,
  avatarUrl: true,
} satisfies Prisma.ChannelSelect

export const VIDEO_ROW_COLUMNS = Prisma.sql`
  v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
  COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
  v.title, v.description,
  v.published_at, v.duration, v.view_count, v.is_hidden, v.is_short,
  v.is_live, v.watched_at, v.saved_position, v.created_at
`
