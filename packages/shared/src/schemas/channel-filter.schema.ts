import { z } from 'zod'

export const FilterFieldSchema = z.enum(['TITLE', 'DESCRIPTION'])
export const FilterModeSchema = z.enum(['WHITELIST', 'BLACKLIST'])

export const ChannelFilterSchema = z.object({
  id: z.number().int().positive(),
  channelId: z.number().int().positive(),
  field: FilterFieldSchema,
  mode: FilterModeSchema,
  expressions: z.array(z.string().min(1).max(200)),
  isEnabled: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

const expressionsSchema = z
  .array(z.string().min(1).max(200))
  .min(1)
  .max(50)
  .refine((arr) => new Set(arr.map((s) => s.toLowerCase())).size === arr.length, {
    message: 'Expressions must be unique (case-insensitive)',
  })

export const CreateChannelFilterSchema = z.object({
  field: FilterFieldSchema,
  mode: FilterModeSchema,
  expressions: expressionsSchema,
})

export const UpdateChannelFilterSchema = z
  .object({
    field: FilterFieldSchema.optional(),
    mode: FilterModeSchema.optional(),
    expressions: expressionsSchema.optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  })

export type FilterField = z.infer<typeof FilterFieldSchema>
export type FilterMode = z.infer<typeof FilterModeSchema>
export type ChannelFilter = z.infer<typeof ChannelFilterSchema>
export type CreateChannelFilterDto = z.infer<typeof CreateChannelFilterSchema>
export type UpdateChannelFilterDto = z.infer<typeof UpdateChannelFilterSchema>
