import { Module } from '@nestjs/common'
import { PrismaModule } from '../../database/prisma.module.js'
import { SettingsModule } from '../settings/settings.module.js'
import { DataController } from './data.controller.js'
import { DataService } from './data.service.js'

@Module({
  imports: [PrismaModule, SettingsModule],
  controllers: [DataController],
  providers: [DataService],
})
export class DataModule {}
