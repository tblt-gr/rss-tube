import { createZodDto } from 'nestjs-zod'
import { z } from 'zod'
import {
  AuthStatusResponseSchema,
  LoginBodySchema,
  LoginResponseSchema,
  MeResponseSchema,
  SetupBodySchema,
  SetupResponseSchema,
  TotpDisableBodySchema,
  TotpRegenerateBodySchema,
  TotpSetupResponseSchema,
  TotpVerifyBodySchema,
  TotpVerifyResponseSchema,
  UpdatePasswordBodySchema,
  UpdateUsernameBodySchema,
} from '@shared/schemas/auth.schema'
import {
  CategoryListQuerySchema,
  CategorySchema,
  CreateCategorySchema,
  ReorderCategoriesSchema,
  SetCategoryChannelsSchema,
  SetCategoryMuteSchema,
  UpdateCategorySchema,
} from '@shared/schemas/category.schema'
import {
  ChannelFilterSchema,
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
} from '@shared/schemas/channel-filter.schema'
import {
  ChannelListQuerySchema,
  ChannelListResponseSchema,
  ChannelSchema,
  CreateChannelSchema,
  DeleteChannelSchema,
  ResolveChannelQuerySchema,
  ResolveChannelResponseSchema,
  UpdateChannelSchema,
} from '@shared/schemas/channel.schema'
import {
  CreateGlobalFilterSchema,
  GlobalFilterSchema,
  UpdateGlobalFilterSchema,
} from '@shared/schemas/global-filter.schema'
import {
  CloseSessionSchema,
  HeartbeatSessionSchema,
  HistoryListQuerySchema,
  HistoryListResponseSchema,
  OpenSessionResponseSchema,
  OpenSessionSchema,
} from '@shared/schemas/watch-session.schema'
import {
  CreateMarkerSchema,
  MarkerListQuerySchema,
  MarkerListResponseSchema,
  MarkerSchema,
  UpdateMarkerSchema,
} from '@shared/schemas/marker.schema'
import {
  AddExternalVideoToPlaylistSchema,
  AddVideoToPlaylistSchema,
  CreatePlaylistSchema,
  MoveVideoInPlaylistSchema,
  PlaylistDetailQuerySchema,
  PlaylistDetailResponseSchema,
  PlaylistListQuerySchema,
  PlaylistListResponseSchema,
  PlaylistNamesResponseSchema,
  PlaylistSchema,
  PlaylistVideoIdsResponseSchema,
  PlaylistVideoResponseSchema,
  PlaylistWithVideosSchema,
  ReorderPlaylistSchema,
  SetPlaylistThumbnailSchema,
  UpdatePlaylistSchema,
} from '@shared/schemas/playlist.schema'
import {
  SettingsResponseSchema,
  SettingsSchema,
  UpdateSettingsSchema,
} from '@shared/schemas/settings.schema'
import { StatsQuerySchema, StatsResponseSchema } from '@shared/schemas/stats.schema'
import {
  HideVideoSchema,
  MaterializeExternalVideoSchema,
  SavePositionSchema,
  VideoCountQuerySchema,
  VideoCountResponseSchema,
  VideoListQuerySchema,
  VideoListResponseSchema,
  VideoSchema,
  VideoSuggestionsQuerySchema,
  VideoSuggestionsResponseSchema,
} from '@shared/schemas/video.schema'
import {
  AppDumpSchema,
  ImportDataTypeSchema,
  ImportSummarySchema,
} from '@shared/schemas/data.schema'
import { RefreshResultSchema } from '@shared/schemas/feed.schema'
import { HealthResponseSchema } from '@shared/schemas/health.schema'

export class SetupBodyDto extends createZodDto(SetupBodySchema) {}
export class LoginBodyDto extends createZodDto(LoginBodySchema) {}
export class UpdateUsernameBodyDto extends createZodDto(UpdateUsernameBodySchema) {}
export class UpdatePasswordBodyDto extends createZodDto(UpdatePasswordBodySchema) {}
export class TotpVerifyBodyDto extends createZodDto(TotpVerifyBodySchema) {}
export class TotpDisableBodyDto extends createZodDto(TotpDisableBodySchema) {}
export class TotpRegenerateBodyDto extends createZodDto(TotpRegenerateBodySchema) {}
export class AuthStatusResponseDto extends createZodDto(AuthStatusResponseSchema) {}
export class SetupResponseDto extends createZodDto(SetupResponseSchema) {}
export class LoginResponseDto extends createZodDto(LoginResponseSchema) {}
export class MeResponseDto extends createZodDto(MeResponseSchema) {}
export class TotpSetupResponseDto extends createZodDto(TotpSetupResponseSchema) {}
export class TotpVerifyResponseDto extends createZodDto(TotpVerifyResponseSchema) {}

export class CategoryListQueryDto extends createZodDto(CategoryListQuerySchema) {}
export class CreateCategoryDto extends createZodDto(CreateCategorySchema) {}
export class ReorderCategoriesDto extends createZodDto(ReorderCategoriesSchema) {}
export class UpdateCategoryDto extends createZodDto(UpdateCategorySchema) {}
export class SetCategoryMuteDto extends createZodDto(SetCategoryMuteSchema) {}
export class SetCategoryChannelsDto extends createZodDto(SetCategoryChannelsSchema) {}
export class CategoryResponseDto extends createZodDto(CategorySchema) {}

export class CreateChannelFilterDto extends createZodDto(CreateChannelFilterSchema) {}
export class UpdateChannelFilterDto extends createZodDto(UpdateChannelFilterSchema) {}
export class ChannelFilterResponseDto extends createZodDto(ChannelFilterSchema) {}

export class CreateChannelDto extends createZodDto(CreateChannelSchema) {}
export class ChannelListQueryDto extends createZodDto(ChannelListQuerySchema) {}
export class UpdateChannelDto extends createZodDto(UpdateChannelSchema) {}
export class DeleteChannelDto extends createZodDto(DeleteChannelSchema) {}
export class ChannelResponseDto extends createZodDto(ChannelSchema) {}
export class ChannelListResponseDto extends createZodDto(ChannelListResponseSchema) {}
export class ResolveChannelQueryDto extends createZodDto(ResolveChannelQuerySchema) {}
export class ResolveChannelResponseDto extends createZodDto(ResolveChannelResponseSchema) {}

export class CreateGlobalFilterDto extends createZodDto(CreateGlobalFilterSchema) {}
export class UpdateGlobalFilterDto extends createZodDto(UpdateGlobalFilterSchema) {}
export class GlobalFilterResponseDto extends createZodDto(GlobalFilterSchema) {}

export class OpenSessionDto extends createZodDto(OpenSessionSchema) {}
export class HeartbeatSessionDto extends createZodDto(HeartbeatSessionSchema) {}
export class CloseSessionDto extends createZodDto(CloseSessionSchema) {}
export class HistoryListQueryDto extends createZodDto(HistoryListQuerySchema) {}
export class OpenSessionResponseDto extends createZodDto(OpenSessionResponseSchema) {}
export class HistoryListResponseDto extends createZodDto(HistoryListResponseSchema) {}

export class MarkerListQueryDto extends createZodDto(MarkerListQuerySchema) {}
export class CreateMarkerDto extends createZodDto(CreateMarkerSchema) {}
export class UpdateMarkerDto extends createZodDto(UpdateMarkerSchema) {}
export class MarkerResponseDto extends createZodDto(MarkerSchema) {}
export class MarkerListResponseDto extends createZodDto(MarkerListResponseSchema) {}

export class CreatePlaylistDto extends createZodDto(CreatePlaylistSchema) {}
export class PlaylistListQueryDto extends createZodDto(PlaylistListQuerySchema) {}
export class PlaylistDetailQueryDto extends createZodDto(PlaylistDetailQuerySchema) {}
export class UpdatePlaylistDto extends createZodDto(UpdatePlaylistSchema) {}
export class AddVideoToPlaylistDto extends createZodDto(AddVideoToPlaylistSchema) {}
export class AddExternalVideoToPlaylistDto extends createZodDto(AddExternalVideoToPlaylistSchema) {}
export class ReorderPlaylistDto extends createZodDto(ReorderPlaylistSchema) {}
export class MoveVideoInPlaylistDto extends createZodDto(MoveVideoInPlaylistSchema) {}
export class SetPlaylistThumbnailDto extends createZodDto(SetPlaylistThumbnailSchema) {}
export class PlaylistResponseDto extends createZodDto(PlaylistSchema) {}
export class PlaylistListResponseDto extends createZodDto(PlaylistListResponseSchema) {}
export class PlaylistWithVideosResponseDto extends createZodDto(PlaylistWithVideosSchema) {}
export class PlaylistDetailResponseDto extends createZodDto(PlaylistDetailResponseSchema) {}
export class PlaylistNamesResponseDto extends createZodDto(PlaylistNamesResponseSchema) {}
export class PlaylistVideoIdsResponseDto extends createZodDto(PlaylistVideoIdsResponseSchema) {}
export class PlaylistVideoResponseDto extends createZodDto(PlaylistVideoResponseSchema) {}

export class UpdateSettingsDto extends createZodDto(UpdateSettingsSchema) {}
export class SettingsResponseDto extends createZodDto(SettingsResponseSchema) {}
export class SettingsExportResponseDto extends createZodDto(SettingsSchema) {}
export class StatsQueryDto extends createZodDto(StatsQuerySchema) {}
export class StatsResponseDto extends createZodDto(StatsResponseSchema) {}

export class VideoListQueryDto extends createZodDto(VideoListQuerySchema) {}
export class VideoCountQueryDto extends createZodDto(VideoCountQuerySchema) {}
export class SavePositionDto extends createZodDto(SavePositionSchema) {}
export class HideVideoDto extends createZodDto(HideVideoSchema) {}
export class VideoSuggestionsQueryDto extends createZodDto(VideoSuggestionsQuerySchema) {}
export class MaterializeExternalVideoDto extends createZodDto(MaterializeExternalVideoSchema) {}
export class VideoResponseDto extends createZodDto(VideoSchema) {}
export class VideoCountResponseDto extends createZodDto(VideoCountResponseSchema) {}
export class VideoListResponseDto extends createZodDto(VideoListResponseSchema) {}
export class VideoSuggestionsResponseDto extends createZodDto(VideoSuggestionsResponseSchema) {}

export class AppDumpResponseDto extends createZodDto(AppDumpSchema) {}
export class ImportProgressEventDto extends createZodDto(
  ImportSummarySchema.partial().extend({ type: ImportDataTypeSchema }),
) {}
export class ImportCompleteEventDto extends createZodDto(ImportSummarySchema) {}
export class ImportErrorEventDto extends createZodDto(z.object({ message: z.string() })) {}
export class RefreshResultResponseDto extends createZodDto(RefreshResultSchema) {}
export class HealthResponseDto extends createZodDto(HealthResponseSchema) {}
