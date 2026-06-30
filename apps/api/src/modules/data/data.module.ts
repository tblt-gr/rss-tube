import { Module } from '@nestjs/common'
import { PrismaModule } from '@database/prisma.module'
import { SettingsModule } from '@modules/settings/settings.module'
import { DataController } from '@modules/data/data.controller'
import { DataExportService } from '@modules/data/data-export.service'
import { DataImportService } from '@modules/data/data-import.service'
import { DataService } from '@modules/data/data.service'

@Module({
  imports: [PrismaModule, SettingsModule],
  controllers: [DataController],
  providers: [DataService, DataImportService, DataExportService],
})
export class DataModule {}
