import { z } from 'zod'

export const RefreshStatusSchema = z.object({
  inProgress: z.boolean(),
  currentChannel: z.number().int().nonnegative(),
  totalChannels: z.number().int().nonnegative(),
})

export const RefreshResultSchema = z.object({
  newVideos: z.number().int().nonnegative(),
})

export type RefreshStatus = z.infer<typeof RefreshStatusSchema>
export type RefreshResult = z.infer<typeof RefreshResultSchema>
