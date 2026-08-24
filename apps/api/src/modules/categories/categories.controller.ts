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
  Query,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  CategoryListQueryDto,
  CategoryResponseDto,
  CreateCategoryDto,
  ReorderCategoriesDto,
  SetCategoryChannelsDto,
  SetCategoryMuteDto,
  UpdateCategoryDto,
} from '@common/openapi/openapi.dto'
import {
  type Category,
  CategoryListQuerySchema,
  CreateCategorySchema,
  ReorderCategoriesSchema,
  SetCategoryChannelsSchema,
  SetCategoryMuteSchema,
  UpdateCategorySchema,
} from '@shared/schemas/category.schema'
import { CategoriesService } from '@modules/categories/categories.service'

@Controller('categories')
@ApiBearerAuth()
@ApiTags('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOkResponse({ type: [CategoryResponseDto] })
  async findAll(
    @Query(new ZodValidationPipe(CategoryListQuerySchema)) query: CategoryListQueryDto,
  ): Promise<Category[]> {
    return this.categoriesService.findAll(query)
  }

  @Post()
  @ApiCreatedResponse({ type: CategoryResponseDto })
  async create(
    @Body(new ZodValidationPipe(CreateCategorySchema)) body: CreateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.create(body)
  }

  @Patch('reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async reorder(
    @Body(new ZodValidationPipe(ReorderCategoriesSchema)) body: ReorderCategoriesDto,
  ): Promise<void> {
    return this.categoriesService.reorder(body)
  }

  @Patch(':id')
  @ApiOkResponse({ type: CategoryResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateCategorySchema)) body: UpdateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.update(id, body)
  }

  @Patch(':id/mute')
  @ApiOkResponse({ type: CategoryResponseDto })
  async setMuted(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SetCategoryMuteSchema)) body: SetCategoryMuteDto,
  ): Promise<Category> {
    return this.categoriesService.setMuted(id, body)
  }

  @Patch(':id/channels')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async setChannels(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SetCategoryChannelsSchema)) body: SetCategoryChannelsDto,
  ): Promise<void> {
    return this.categoriesService.setChannels(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.categoriesService.remove(id)
  }
}
