import { z } from 'zod'
import { DEFAULT_PAGE_LIMIT } from '../constants.js'
import { VideoSchema } from './video.schema'

export const MarkerSchema = z.object({
  id: z.number().int().positive(),
  videoId: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  note: z.string().nullable(),
  createdAt: z.string().datetime(),
})

export const MarkerWithVideoSchema = MarkerSchema.extend({ video: VideoSchema })

export const MarkerSortBySchema = z.enum(['recent', 'video-az', 'marker-az'])

export const MarkerListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_LIMIT),
  q: z.string().trim().min(1).max(200).optional(),
  sortBy: MarkerSortBySchema.default('recent'),
})

export const MarkerListResponseSchema = z.object({
  markers: z.array(MarkerWithVideoSchema),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const CreateMarkerSchema = z.object({
  position: z.number().int().nonnegative().max(86400),
  note: z.string().max(500).optional(),
})

export const UpdateMarkerSchema = z.object({
  note: z.string().max(500).optional(),
})

export type Marker = z.infer<typeof MarkerSchema>
export type MarkerWithVideo = z.infer<typeof MarkerWithVideoSchema>
export type MarkerListQuery = z.infer<typeof MarkerListQuerySchema>
export type MarkerListResponse = z.infer<typeof MarkerListResponseSchema>
export type CreateMarkerDto = z.infer<typeof CreateMarkerSchema>
export type UpdateMarkerDto = z.infer<typeof UpdateMarkerSchema>
