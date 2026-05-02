import { z } from 'zod'

export const ChannelSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(255),
  rssUrl: z.string().url(),
  avatarUrl: z.string().url().nullable(),
  categoryId: z.number().int().positive().nullable(),
  muted: z.boolean(),
  filterShorts: z.boolean(),
  filterLive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  youtubeChannelId: z.string().nullable(),
})

export const CreateChannelSchema = z.object({
  rssUrl: z
    .string()
    .url()
    .refine(
      (url) => {
        const parsed = new URL(url)
        const isHttps = parsed.protocol === 'https:'
        const isYouTube =
          parsed.hostname === 'youtube.com' ||
          parsed.hostname === 'www.youtube.com' ||
          parsed.hostname === 'youtu.be'
        return isHttps && isYouTube
      },
      {
        message: 'rssUrl must be an HTTPS URL from YouTube domains',
      }
    ),
  categoryId: z.number().int().positive().optional(),
})

export const UpdateChannelSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  avatarUrl: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), { message: 'Avatar URL must use HTTPS' })
    .nullable()
    .optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  muted: z.boolean().optional(),
  filterShorts: z.boolean().optional(),
  filterLive: z.boolean().optional(),
})

export type Channel = z.infer<typeof ChannelSchema>
export type CreateChannelDto = z.infer<typeof CreateChannelSchema>
export type UpdateChannelDto = z.infer<typeof UpdateChannelSchema>
