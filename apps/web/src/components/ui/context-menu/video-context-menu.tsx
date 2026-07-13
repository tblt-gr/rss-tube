import type { TFunction } from 'i18next'
import type { Video } from '@shared/schemas/video.schema'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import type { ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'

export type VideoContextMenuActionType =
  | 'addToQueue'
  | 'watchLater'
  | 'saveToPlaylist'
  | 'hideVideo'
  | 'unhideVideo'
  | 'removeFromPlaylist'
  | 'deleteMarker'
  | 'editMarker'

export interface VideoContextMenuAction {
  type: VideoContextMenuActionType
  onSelect: (video: Video) => void
  label?: string
  tone?: 'default' | 'danger'
}

const VIDEO_ACTIONS: Record<
  VideoContextMenuActionType,
  {
    icon: IconName
    labelKey: string
  }
> = {
  addToQueue: {
    icon: 'queue-add',
    labelKey: 'feed.contextMenu.addToQueue',
  },
  watchLater: {
    icon: 'watch-later',
    labelKey: 'feed.contextMenu.watchLater',
  },
  saveToPlaylist: {
    icon: 'save-to-playlist',
    labelKey: 'feed.contextMenu.saveToPlaylist',
  },
  hideVideo: {
    icon: 'hide',
    labelKey: 'feed.contextMenu.hideVideo',
  },
  unhideVideo: {
    icon: 'unhide',
    labelKey: 'feed.contextMenu.unhideVideo',
  },
  removeFromPlaylist: {
    icon: 'delete',
    labelKey: 'playlistView.contextMenu.removeFromPlaylist',
  },
  deleteMarker: {
    icon: 'delete',
    labelKey: 'markersPage.contextMenu.deleteMarker',
  },
  editMarker: {
    icon: 'edit',
    labelKey: 'markersPage.contextMenu.editMarker',
  },
}

export function createVideoContextMenuItems(
  video: Video,
  t: TFunction,
  actions: VideoContextMenuAction[],
): ContextMenuEntry[] {
  return actions.map((action) => {
    const definition = VIDEO_ACTIONS[action.type]

    return {
      icon: <Icon name={definition.icon} aria-hidden />,
      label: action.label ?? t(definition.labelKey),
      tone: action.tone,
      onClick: () => action.onSelect(video),
    }
  })
}
