import { z } from 'zod'
import { VideoSchema } from './video.schema'

export const MarkerSchema = z.object({
  id: z.number().int(),
  videoId: z.number().int(),
  position: z.number().int().nonnegative(),
  note: z.string().nullable(),
  createdAt: z.string().datetime(),
})

export const MarkerWithVideoSchema = MarkerSchema.extend({ video: VideoSchema })

export const CreateMarkerSchema = z.object({
  position: z.number().int().nonnegative().max(86400),
  note: z.string().max(500).optional(),
})

export type Marker = z.infer<typeof MarkerSchema>
export type MarkerWithVideo = z.infer<typeof MarkerWithVideoSchema>
export type CreateMarkerDto = z.infer<typeof CreateMarkerSchema>
