import { z } from 'zod'
import { FilterFieldSchema } from './channel-filter.schema.js'

export const GlobalFilterSchema = z.object({
  id: z.number().int().positive(),
  field: FilterFieldSchema,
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

export const CreateGlobalFilterSchema = z.object({
  field: FilterFieldSchema,
  expressions: expressionsSchema,
})

export const UpdateGlobalFilterSchema = z
  .object({
    field: FilterFieldSchema.optional(),
    expressions: expressionsSchema.optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  })

export type GlobalFilter = z.infer<typeof GlobalFilterSchema>
export type CreateGlobalFilterDto = z.infer<typeof CreateGlobalFilterSchema>
export type UpdateGlobalFilterDto = z.infer<typeof UpdateGlobalFilterSchema>
