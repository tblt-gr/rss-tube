import { createZodDto } from 'nestjs-zod'
import {
  LoginBodySchema,
  SetupBodySchema,
  TotpDisableBodySchema,
  TotpRegenerateBodySchema,
  TotpVerifyBodySchema,
  UpdatePasswordBodySchema,
  UpdateUsernameBodySchema,
} from '@shared/schemas/auth.schema'
import {
  CreateCategorySchema,
  CategoryListQuerySchema,
  ReorderCategoriesSchema,
  SetCategoryChannelsSchema,
  SetCategoryMuteSchema,
  UpdateCategorySchema,
} from '@shared/schemas/category.schema'
import {
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
} from '@shared/schemas/channel-filter.schema'
import {
  ChannelListQuerySchema,
  CreateChannelSchema,
  DeleteChannelSchema,
  UpdateChannelSchema,
} from '@shared/schemas/channel.schema'
import {
  CreateGlobalFilterSchema,
  UpdateGlobalFilterSchema,
} from '@shared/schemas/global-filter.schema'
import {
  CloseSessionSchema,
  HeartbeatSessionSchema,
  HistoryListQuerySchema,
  OpenSessionSchema,
} from '@shared/schemas/watch-session.schema'
import {
  CreateMarkerSchema,
  MarkerListQuerySchema,
  UpdateMarkerSchema,
} from '@shared/schemas/marker.schema'
import {
  AddExternalVideoToPlaylistSchema,
  AddVideoToPlaylistSchema,
  CreatePlaylistSchema,
  MoveVideoInPlaylistSchema,
  PlaylistDetailQuerySchema,
  PlaylistListQuerySchema,
  ReorderPlaylistSchema,
  SetPlaylistThumbnailSchema,
  UpdatePlaylistSchema,
} from '@shared/schemas/playlist.schema'
import { UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import { StatsQuerySchema } from '@shared/schemas/stats.schema'
import {
  HideVideoSchema,
  MaterializeExternalVideoSchema,
  SavePositionSchema,
  VideoListQuerySchema,
  VideoSuggestionsQuerySchema,
} from '@shared/schemas/video.schema'

export class SetupBodyDto extends createZodDto(SetupBodySchema) {}
export class LoginBodyDto extends createZodDto(LoginBodySchema) {}
export class UpdateUsernameBodyDto extends createZodDto(UpdateUsernameBodySchema) {}
export class UpdatePasswordBodyDto extends createZodDto(UpdatePasswordBodySchema) {}
export class TotpVerifyBodyDto extends createZodDto(TotpVerifyBodySchema) {}
export class TotpDisableBodyDto extends createZodDto(TotpDisableBodySchema) {}
export class TotpRegenerateBodyDto extends createZodDto(TotpRegenerateBodySchema) {}

export class CategoryListQueryDto extends createZodDto(CategoryListQuerySchema) {}
export class CreateCategoryDto extends createZodDto(CreateCategorySchema) {}
export class ReorderCategoriesDto extends createZodDto(ReorderCategoriesSchema) {}
export class UpdateCategoryDto extends createZodDto(UpdateCategorySchema) {}
export class SetCategoryMuteDto extends createZodDto(SetCategoryMuteSchema) {}
export class SetCategoryChannelsDto extends createZodDto(SetCategoryChannelsSchema) {}

export class CreateChannelFilterDto extends createZodDto(CreateChannelFilterSchema) {}
export class UpdateChannelFilterDto extends createZodDto(UpdateChannelFilterSchema) {}

export class CreateChannelDto extends createZodDto(CreateChannelSchema) {}
export class ChannelListQueryDto extends createZodDto(ChannelListQuerySchema) {}
export class UpdateChannelDto extends createZodDto(UpdateChannelSchema) {}
export class DeleteChannelDto extends createZodDto(DeleteChannelSchema) {}

export class CreateGlobalFilterDto extends createZodDto(CreateGlobalFilterSchema) {}
export class UpdateGlobalFilterDto extends createZodDto(UpdateGlobalFilterSchema) {}

export class OpenSessionDto extends createZodDto(OpenSessionSchema) {}
export class HeartbeatSessionDto extends createZodDto(HeartbeatSessionSchema) {}
export class CloseSessionDto extends createZodDto(CloseSessionSchema) {}
export class HistoryListQueryDto extends createZodDto(HistoryListQuerySchema) {}

export class MarkerListQueryDto extends createZodDto(MarkerListQuerySchema) {}
export class CreateMarkerDto extends createZodDto(CreateMarkerSchema) {}
export class UpdateMarkerDto extends createZodDto(UpdateMarkerSchema) {}

export class CreatePlaylistDto extends createZodDto(CreatePlaylistSchema) {}
export class PlaylistListQueryDto extends createZodDto(PlaylistListQuerySchema) {}
export class PlaylistDetailQueryDto extends createZodDto(PlaylistDetailQuerySchema) {}
export class UpdatePlaylistDto extends createZodDto(UpdatePlaylistSchema) {}
export class AddVideoToPlaylistDto extends createZodDto(AddVideoToPlaylistSchema) {}
export class AddExternalVideoToPlaylistDto extends createZodDto(AddExternalVideoToPlaylistSchema) {}
export class ReorderPlaylistDto extends createZodDto(ReorderPlaylistSchema) {}
export class MoveVideoInPlaylistDto extends createZodDto(MoveVideoInPlaylistSchema) {}
export class SetPlaylistThumbnailDto extends createZodDto(SetPlaylistThumbnailSchema) {}

export class UpdateSettingsDto extends createZodDto(UpdateSettingsSchema) {}
export class StatsQueryDto extends createZodDto(StatsQuerySchema) {}

export class VideoListQueryDto extends createZodDto(VideoListQuerySchema) {}
export class SavePositionDto extends createZodDto(SavePositionSchema) {}
export class HideVideoDto extends createZodDto(HideVideoSchema) {}
export class VideoSuggestionsQueryDto extends createZodDto(VideoSuggestionsQuerySchema) {}
export class MaterializeExternalVideoDto extends createZodDto(MaterializeExternalVideoSchema) {}
