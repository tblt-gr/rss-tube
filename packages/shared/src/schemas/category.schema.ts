import { z } from 'zod'

export const CategorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(100),
  position: z.number().int().nonnegative(),
  muted: z.boolean(),
  channelCount: z.number().int().nonnegative(),
  videoCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
})

export const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100),
})

export const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(100),
})

export const ReorderCategoriesSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).min(1),
})

export const SetCategoryMuteSchema = z.object({
  muted: z.boolean(),
})

export const SetCategoryChannelsSchema = z.object({
  channelIds: z.array(z.number().int().positive()),
})

export type Category = z.infer<typeof CategorySchema>
export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>
export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>
export type ReorderCategoriesDto = z.infer<typeof ReorderCategoriesSchema>
export type SetCategoryMuteDto = z.infer<typeof SetCategoryMuteSchema>
export type SetCategoryChannelsDto = z.infer<typeof SetCategoryChannelsSchema>
