import { z } from 'zod'

export const FilterFieldSchema = z.enum(['TITLE', 'DESCRIPTION'])
export const FilterModeSchema = z.enum(['WHITELIST', 'BLACKLIST'])

export const ChannelFilterSchema = z.object({
  id: z.number().int().positive(),
  channelId: z.number().int().positive(),
  field: FilterFieldSchema,
  mode: FilterModeSchema,
  expressions: z.array(z.string().min(1).max(200)),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const CreateChannelFilterSchema = z.object({
  field: FilterFieldSchema,
  mode: FilterModeSchema,
  expressions: z.array(z.string().min(1).max(200)).min(1),
})

export const UpdateChannelFilterSchema = z.object({
  field: FilterFieldSchema.optional(),
  mode: FilterModeSchema.optional(),
  expressions: z.array(z.string().min(1).max(200)).min(1).optional(),
})

export type FilterField = z.infer<typeof FilterFieldSchema>
export type FilterMode = z.infer<typeof FilterModeSchema>
export type ChannelFilter = z.infer<typeof ChannelFilterSchema>
export type CreateChannelFilterDto = z.infer<typeof CreateChannelFilterSchema>
export type UpdateChannelFilterDto = z.infer<typeof UpdateChannelFilterSchema>
