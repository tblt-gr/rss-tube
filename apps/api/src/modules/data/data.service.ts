import { Injectable } from '@nestjs/common'
import type { AppDump, ImportOptions, ImportSummary } from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { PlaylistType } from '@prisma/client'
import { PrismaService } from '@database/prisma.service'
import { DataExportService } from '@modules/data/data-export.service'
import { DataImportService } from '@modules/data/data-import.service'

type ProgressCallback = (type: string, data: Partial<ImportSummary>) => void

@Injectable()
export class DataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly importService: DataImportService,
    private readonly exportService: DataExportService,
  ) {}

  async exportSettings() {
    return this.exportService.exportSettings()
  }

  async exportAll(): Promise<AppDump> {
    return this.exportService.exportAll()
  }

  async importSettings(dto: UpdateSettingsDto) {
    return this.importService.importSettings(dto)
  }

  async importAll(
    dump: AppDump,
    options?: ImportOptions,
    onProgress?: ProgressCallback,
  ): Promise<ImportSummary> {
    return this.importService.importAll(dump, options, onProgress)
  }

  async resetAll(): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const defaultPlaylists = await tx.playlist.findMany({
        where: { type: PlaylistType.DEFAULT },
        select: { id: true },
      })
      const defaultPlaylistIds = defaultPlaylists.map((p) => p.id)

      if (defaultPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: defaultPlaylistIds } } })
      }
      await tx.playlist.deleteMany({ where: { type: PlaylistType.DEFAULT } })

      const systemPlaylists = await tx.playlist.findMany({
        where: { type: { in: [PlaylistType.WATCH_LATER, PlaylistType.LIKES] } },
        select: { id: true },
      })
      const systemPlaylistIds = systemPlaylists.map((p) => p.id)

      if (systemPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: systemPlaylistIds } } })
      }

      await tx.watchSession.deleteMany()
      await tx.marker.deleteMany()
      await tx.video.deleteMany()
      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
      await tx.globalFilter.deleteMany()
    })
  }
}
