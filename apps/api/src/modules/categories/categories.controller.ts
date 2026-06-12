import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  CreateCategorySchema,
  ReorderCategoriesSchema,
  SetCategoryChannelsSchema,
  SetCategoryMuteSchema,
  UpdateCategorySchema,
  type Category,
  type CreateCategoryDto,
  type ReorderCategoriesDto,
  type SetCategoryChannelsDto,
  type SetCategoryMuteDto,
  type UpdateCategoryDto,
} from '@shared/schemas/category.schema'
import { CategoriesService } from './categories.service.js'

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  async findAll(): Promise<Category[]> {
    return this.categoriesService.findAll()
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreateCategorySchema)) body: CreateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.create(body)
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorder(
    @Body(new ZodValidationPipe(ReorderCategoriesSchema)) body: ReorderCategoriesDto,
  ): Promise<void> {
    return this.categoriesService.reorder(body)
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateCategorySchema)) body: UpdateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.update(id, body)
  }

  @Patch(':id/mute')
  async setMuted(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SetCategoryMuteSchema)) body: SetCategoryMuteDto,
  ): Promise<Category> {
    return this.categoriesService.setMuted(id, body)
  }

  @Patch(':id/channels')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setChannels(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SetCategoryChannelsSchema)) body: SetCategoryChannelsDto,
  ): Promise<void> {
    return this.categoriesService.setChannels(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.categoriesService.remove(id)
  }
}
