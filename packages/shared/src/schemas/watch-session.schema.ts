import { z } from 'zod'
import { DEFAULT_PAGE_LIMIT } from '../constants.js'
import { VideoSchema } from './video.schema'

export const OpenSessionSchema = z.object({
  videoId: z.number().int().positive(),
})

export const HeartbeatSessionSchema = z.object({
  position: z.number().int().nonnegative(),
  watchedDuration: z.number().int().nonnegative(),
})

export const CloseSessionSchema = z.object({
  position: z.number().int().nonnegative(),
  watchedDuration: z.number().int().nonnegative(),
  videoDuration: z.number().int().positive().optional(),
})

export const OpenSessionResponseSchema = z.object({
  id: z.number().int().positive(),
  videoId: z.number().int().positive(),
  startedAt: z.string().datetime(),
})

export const HistoryItemSchema = z.object({
  video: VideoSchema,
  lastWatchedAt: z.string().datetime(),
  watchCount: z.number().int().nonnegative(),
  lastSessionId: z.number().int().positive(),
})

export const HistoryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_LIMIT),
  period: z.enum(['today', 'week', 'month', 'all']).optional(),
  q: z.string().trim().min(1).max(200).optional(),
})

export const HistoryListResponseSchema = z.object({
  items: z.array(HistoryItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
})

export type OpenSessionDto = z.infer<typeof OpenSessionSchema>
export type HeartbeatSessionDto = z.infer<typeof HeartbeatSessionSchema>
export type CloseSessionDto = z.infer<typeof CloseSessionSchema>
export type OpenSessionResponse = z.infer<typeof OpenSessionResponseSchema>
export type HistoryItem = z.infer<typeof HistoryItemSchema>
export type HistoryListQuery = z.infer<typeof HistoryListQuerySchema>
export type HistoryListResponse = z.infer<typeof HistoryListResponseSchema>
