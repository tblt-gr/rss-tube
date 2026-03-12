import { z } from 'zod'

export const CategorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(100),
  createdAt: z.string().datetime(),
})

export const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100),
})

export const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(100),
})

export type Category = z.infer<typeof CategorySchema>
export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>
export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>
