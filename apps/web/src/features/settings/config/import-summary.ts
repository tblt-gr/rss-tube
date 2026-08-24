import type { TFunction } from 'i18next'
import type { ImportDataType, ImportSummary } from '@shared/schemas/data.schema'

type PushToast = (message: string, type?: 'success' | 'error') => void

export function createEmptyImportSummary(): ImportSummary {
  return {
    categories: { created: 0, skipped: 0 },
    channels: { created: 0, skipped: 0 },
    globalFilters: { created: 0, skipped: 0 },
    playlists: { created: 0, skipped: 0, renamed: 0 },
    videos: { created: 0, skipped: 0 },
    markers: { created: 0, skipped: 0 },
    watchSessions: { created: 0 },
    videoProgress: { upserted: 0 },
    settings: { applied: false },
  }
}

export function pushImportTypeToast(
  type: ImportDataType,
  summary: ImportSummary,
  push: PushToast,
  t: TFunction,
) {
  switch (type) {
    case 'categoriesAndChannels': {
      const params = {
        created: summary.channels.created + summary.categories.created,
        skipped: summary.channels.skipped + summary.categories.skipped,
      }
      if (params.created + params.skipped > 0)
        push(t('importOptionsDialog.importSuccessChannels', params))
      break
    }
    case 'globalFilters': {
      const params = {
        created: summary.globalFilters.created,
        skipped: summary.globalFilters.skipped,
      }
      if (params.created + params.skipped > 0)
        push(t('importOptionsDialog.importSuccessGlobalFilters', params))
      break
    }
    case 'videos': {
      const params = { created: summary.videos.created, skipped: summary.videos.skipped }
      if (params.created + params.skipped > 0)
        push(t('importOptionsDialog.importSuccessVideos', params))
      break
    }
    case 'markers': {
      const params = { created: summary.markers.created, skipped: summary.markers.skipped }
      if (params.created + params.skipped > 0)
        push(t('importOptionsDialog.importSuccessMarkers', params))
      break
    }
    case 'watchSessionsAndProgress': {
      const params = {
        created: summary.watchSessions.created,
        upserted: summary.videoProgress.upserted,
      }
      if (params.created + params.upserted > 0)
        push(t('importOptionsDialog.importSuccessWatchSessions', params))
      break
    }
    case 'playlists': {
      const params = {
        created: summary.playlists.created,
        skipped: summary.playlists.skipped,
        renamed: summary.playlists.renamed,
      }
      if (params.created + params.skipped + params.renamed > 0)
        push(t('importOptionsDialog.importSuccessPlaylists', params))
      break
    }
    case 'settings': {
      if (summary.settings.applied) push(t('importOptionsDialog.importSuccessSettings'))
      break
    }
  }
}
