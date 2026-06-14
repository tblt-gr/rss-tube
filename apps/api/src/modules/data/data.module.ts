import { Module } from '@nestjs/common'
import { PrismaModule } from '../../database/prisma.module.js'
import { SettingsModule } from '../settings/settings.module.js'
import { DataController } from './data.controller.js'
import { DataImportService } from './data-import.service.js'
import { DataService } from './data.service.js'

@Module({
  imports: [PrismaModule, SettingsModule],
  controllers: [DataController],
  providers: [DataService, DataImportService],
})
export class DataModule {}
