import { Module } from '@nestjs/common'
import { EventsGateway } from '@websocket/events.gateway'

@Module({
  providers: [EventsGateway],
  exports: [EventsGateway],
})
export class WebsocketModule {}
